<?php
declare(strict_types=1);

// Tests du script du formulaire (architecture.md §6.1), sans dépendance : php tests/php/contact-handler.test.php
define('PORTFOLIO_ENTREE', true);
require __DIR__ . '/../../public/_app/ContactHandler.php';

$echecs = 0;
$total = 0;
function verifier(string $nom, bool $condition): void
{
    global $echecs, $total;
    $total++;
    if (!$condition) {
        $echecs++;
        echo "ÉCHEC : $nom\n";
    }
}

const ORIGINE = 'https://portfolio.example';
$config = ['origine' => ORIGINE, 'cle_hmac' => str_repeat('k', 32)];

function serveur(array $plus = []): array
{
    return $plus + ['REQUEST_METHOD' => 'POST', 'HTTP_ORIGIN' => ORIGINE, 'CONTENT_TYPE' => 'application/json', 'CONTENT_LENGTH' => '200', 'REMOTE_ADDR' => '203.0.113.7'];
}
const T = 1_000_000; // heure du serveur dans les tests, en secondes
/** Jeton donné par le vrai script, $age ms avant $t. */
function jeton(int $age = 8000, int $t = T, string $cle = ''): string
{
    $config = ['origine' => ORIGINE, 'cle_hmac' => $cle ?: $GLOBALS['config']['cle_hmac']];
    $h = new ContactHandler($config, ContactHandler::ouvrir(':memory:'), fn () => 200, fn () => null, $t * 1000 - $age);
    return $h->traiter(serveur(), '{"action":"jeton"}')[1]['jeton'];
}
/** Message complet, avec un jeton neuf à chaque appel sauf si $plus en donne un. */
function corps(array $plus = []): string
{
    return json_encode($plus + ['nom' => 'Camille', 'email' => 'camille@example.org', 'demande' => '', 'message' => 'Bonjour, je souhaite créer une application.', 'accord' => true, 'site_web' => '', 'jeton' => jeton()]);
}
/** @param int|callable(array): int $resend statut rendu par le faux envoi, ou faux envoi complet */
function script(PDO $db, int|callable $resend = 200, ?array &$envois = null, ?array &$journal = null, int $t = T): ContactHandler
{
    $envois ??= [];
    $journal ??= [];
    $envoyer = function (array $e) use (&$envois, $resend) { $envois[] = $e; return is_int($resend) ? $resend : $resend($e); };
    return new ContactHandler($GLOBALS['config'], $db, $envoyer, function (string $c) use (&$journal) { $journal[] = $c; }, $t * 1000);
}
function nouveau(array $config, int $statutResend = 200, ?array &$envois = null, ?array &$journal = null): ContactHandler
{
    $envois = $journal = [];
    return script(ContactHandler::ouvrir(':memory:'), $statutResend, $envois, $journal);
}

// Méthode, origine, format, taille
$h = nouveau($config, 200, $envois);
verifier('GET refusé (405 + Allow)', $h->traiter(serveur(['REQUEST_METHOD' => 'GET']), '')[0] === 405 && $h->traiter(serveur(['REQUEST_METHOD' => 'GET']), '')[2]['Allow'] === 'POST');
verifier('sans Origin : 403', $h->traiter(array_diff_key(serveur(), ['HTTP_ORIGIN' => 1]), corps())[0] === 403);
verifier('autre origine : 403', $h->traiter(serveur(['HTTP_ORIGIN' => 'https://portfolio.example.evil.com']), corps())[0] === 403);
verifier('origine avec port : 403', $h->traiter(serveur(['HTTP_ORIGIN' => ORIGINE . ':8443']), corps())[0] === 403);
verifier('Sec-Fetch-Site cross-site : 403', $h->traiter(serveur(['HTTP_SEC_FETCH_SITE' => 'cross-site']), corps())[0] === 403);
verifier('Content-Type formulaire : 415', $h->traiter(serveur(['CONTENT_TYPE' => 'application/x-www-form-urlencoded']), corps())[0] === 415);
verifier('Content-Type avec charset accepté', $h->traiter(serveur(['CONTENT_TYPE' => 'application/json; charset=utf-8']), corps())[0] === 200);
verifier('corps de plus de 16 Ko : 413', $h->traiter(serveur(), str_repeat('a', 16385))[0] === 413);
verifier('Content-Length trop grand : 413', $h->traiter(serveur(['CONTENT_LENGTH' => '20000']), corps())[0] === 413);
verifier('JSON invalide : 400', $h->traiter(serveur(), '{pas du json')[0] === 400);

// Anti-robots : réponse neutre sans envoi
$h = nouveau($config, 200, $envois);
verifier('champ piège : 200 neutre', $h->traiter(serveur(), corps(['site_web' => 'http://spam']))[0] === 200);
foreach ([['x'], 1, true, null] as $valeur) {
    verifier('champ piège non textuel : 200 neutre : ' . json_encode($valeur), $h->traiter(serveur(), corps(['site_web' => $valeur]))[0] === 200);
}
verifier('aucun e-mail envoyé aux robots', count($envois) === 0);

// Jeton : le serveur mesure lui-même le délai ; tout refus est clair (403), jamais un faux succès
$db = ContactHandler::ouvrir(':memory:');
$envois = [];
$h = script($db, 200, $envois);
$bon = jeton();
[$v, $heure, $id, $mac] = explode('.', $bon);
$refuses = [
    'absent' => null, 'vide' => '', 'nombre' => 1, 'tableau' => [$bon], 'inventé' => 'v1.1.a.b',
    'heure modifiée' => "$v." . ((int) $heure - 60_000) . ".$id.$mac",
    'identifiant modifié' => "$v.$heure." . strrev($id) . ".$mac",
    'signature modifiée' => "$v.$heure.$id." . strrev($mac),
    'signature absente' => "$v.$heure.$id",
    'retour à la ligne ajouté' => "$bon\n",
    'autre clé' => jeton(8000, T, str_repeat('x', 32)),
    'trop récent (2 999 ms)' => jeton(2999),
    'expiré (2 h + 1 ms)' => jeton(7_200_001),
    'daté du futur' => jeton(-1),
];
foreach ($refuses as $nom => $x) {
    verifier("jeton refusé : $nom", $h->traiter(serveur(), corps(['jeton' => $x])) === [403, ['erreur' => 'jeton'], []]);
}
verifier('durée déclarée par le navigateur ignorée', $h->traiter(serveur(), corps(['jeton' => jeton(10), 'duree' => 999_999]))[0] === 403);
verifier('aucun envoi ni aucune écriture pour un jeton refusé', $envois === [] && $db->query('SELECT COUNT(*) FROM sqlite_master')->fetchColumn() == 0);
verifier('jeton de 3 000 ms accepté', $h->traiter(serveur(), corps(['jeton' => jeton(3000)]))[0] === 200);
verifier('jeton de 2 h accepté', $h->traiter(serveur(), corps(['jeton' => jeton(7_200_000)]))[0] === 200);
verifier('jeton refusé à une autre origine', $h->traiter(serveur(['HTTP_ORIGIN' => 'https://evil.example']), '{"action":"jeton"}')[0] === 403);
verifier('deux jetons toujours différents', jeton() !== jeton());

// Usage unique, rejeu et plusieurs onglets
$envois = [];
$h = script(ContactHandler::ouvrir(':memory:'), 200, $envois);
$a = jeton();
$b = jeton();
verifier('erreur de saisie : le jeton reste utilisable', $h->traiter(serveur(), corps(['jeton' => $a, 'nom' => '']))[0] === 422 && $h->traiter(serveur(), corps(['jeton' => $a]))[0] === 200);
verifier('même requête rejouée : confirmée sans second envoi', $h->traiter(serveur(), corps(['jeton' => $a])) === [200, ['ok' => true], []] && count($envois) === 1);
verifier('même jeton pour un autre message : refusé', $h->traiter(serveur(), corps(['jeton' => $a, 'message' => 'Un tout autre message, assez long.'])) === [403, ['erreur' => 'jeton'], []] && count($envois) === 1);
verifier('second onglet, autre jeton : accepté', $h->traiter(serveur(), corps(['jeton' => $b]))[0] === 200 && count($envois) === 2);
verifier('une clé d\'idempotence par jeton', $envois[0]['cle'] !== $envois[1]['cle'] && preg_match('/^contact-[0-9a-f]{32}$/D', $envois[0]['cle']) === 1);

// Validation
$h = nouveau($config);
$r = $h->traiter(serveur(), corps(['nom' => '', 'email' => 'x@', 'demande' => 'Inconnue', 'message' => 'trop court', 'accord' => false]));
verifier('422 avec la liste des champs', $r[0] === 422 && $r[1]['champs'] === ['nom', 'email', 'demande', 'message', 'accord']);
verifier('message de 20 caractères accentués accepté', ContactHandler::valider(['nom' => 'A', 'email' => 'a@b.fr', 'message' => str_repeat('é', 20), 'accord' => true])[0] === []);
verifier('message de 3001 caractères refusé', in_array('message', ContactHandler::valider(['nom' => 'A', 'email' => 'a@b.fr', 'message' => str_repeat('é', 3001), 'accord' => true])[0], true));
verifier('accord en texte refusé (doit être true)', in_array('accord', ContactHandler::valider(['nom' => 'A', 'email' => 'a@b.fr', 'message' => str_repeat('a', 30), 'accord' => 'true'])[0], true));
verifier('demande facultative acceptée', ContactHandler::valider(['nom' => 'A', 'email' => 'a@b.fr', 'demande' => 'Construire', 'message' => str_repeat('a', 30), 'accord' => true])[0] === []);
$tel = fn ($t) => in_array('telephone', ContactHandler::valider(['nom' => 'A', 'email' => 'a@b.fr', 'telephone' => $t, 'message' => str_repeat('a', 30), 'accord' => true])[0], true);
// Mêmes numéros vérifiés par tests/unit/validation.test.ts.
$telephones = json_decode((string) file_get_contents(__DIR__ . '/../telephones.json'), true);
foreach (['', null, ...$telephones['acceptes']] as $t) {
    verifier('téléphone accepté : ' . json_encode($t), !$tel($t));
}
foreach ($telephones['refuses'] as $t) {
    verifier('téléphone refusé : ' . json_encode($t), $tel($t));
}
[$champs, $valeurs] = ContactHandler::valider(['nom' => "\u{A0}Camille\u{202F}", 'email' => "camille@example.org\u{A0}"]);
verifier('espaces insécables retirées autour du nom et de l\'e-mail', !array_intersect(['nom', 'email'], $champs) && $valeurs['nom'] === 'Camille' && $valeurs['email'] === 'camille@example.org');
verifier('nom fait seulement d\'espaces insécables refusé', in_array('nom', ContactHandler::valider(['nom' => "\u{A0}\u{202F}"])[0], true));
// Mêmes adresses vérifiées par tests/unit/validation.test.ts.
$emails = json_decode((string) file_get_contents(__DIR__ . '/../emails.json'), true);
foreach ($emails['acceptes'] as $x) {
    verifier('e-mail accepté : ' . json_encode($x), !in_array('email', ContactHandler::valider(['email' => $x])[0], true));
}
foreach ($emails['refuses'] as $x) {
    verifier('e-mail refusé : ' . json_encode($x), in_array('email', ContactHandler::valider(['email' => $x])[0], true));
}
foreach ($emails['nettoyes'] as ['saisi' => $x, 'attendu' => $attendu]) {
    [$champs, $valeurs] = ContactHandler::valider(['email' => $x]);
    verifier('e-mail collé nettoyé : ' . json_encode($x), !in_array('email', $champs, true) && $valeurs['email'] === $attendu);
}
verifier('e-mail fait seulement de caractères invisibles refusé', in_array('email', ContactHandler::valider(['email' => " \u{200B}\u{2060} "])[0], true));
$h = nouveau($config, 200, $envois);
$h->traiter(serveur(), corps(['email' => "\u{200B}camille@exam\u{2060}ple.org\u{FEFF}"]));
verifier('adresse nettoyée dans « Répondre à » et dans le texte', $envois[0]['reply_to'] === 'camille@example.org' && str_contains($envois[0]['text'], "\nE-mail : camille@example.org\n"));
$invisibles = str_repeat("\u{200B}", 30);
verifier('nom et message invisibles refusés', !array_diff(['nom', 'message'], ContactHandler::valider(['nom' => "\u{200B}\u{2060}", 'message' => $invisibles])[0]));
verifier('caractères invisibles non comptés dans les 20 du message', in_array('message', ContactHandler::valider(['message' => 'a' . $invisibles])[0], true));
verifier('vrai nom avec un caractère invisible accepté', !in_array('nom', ContactHandler::valider(['nom' => "Ca\u{200B}mille"])[0], true));
foreach (['Projet freelance', "Offre d'emploi"] as $ancien) {
    [$champs, $valeurs] = ContactHandler::valider(['demande' => $ancien]);
    verifier("ancien choix reçu comme « Autre » : $ancien", !in_array('demande', $champs, true) && $valeurs['demande'] === 'Autre');
}

// Anti-injection dans l'e-mail
$e = ContactHandler::email(['nom' => "Camille\r\nBcc: x@y.z\u{2028}Besoin : faux\u{85}Autre", 'email' => "a@b.fr\nBcc: x@y.z", 'telephone' => '', 'demande' => '', 'message' => 'texte']);
verifier('objet sans retour à la ligne', !preg_match('/[\r\n]/', $e['subject']));
verifier('Répondre à sans retour à la ligne', !preg_match('/[\r\n]/', $e['reply_to']));
verifier('nom sur une seule ligne dans le texte', str_starts_with($e['text'], "Nom : Camille Bcc: x@y.z Besoin : faux Autre\nE-mail : "));

// Envoi réussi et limites de demandes (3 par 10 min, R10)
$h = nouveau($config, 200, $envois);
for ($i = 0; $i < 3; $i++) {
    verifier("envoi " . ($i + 1) . " accepté", $h->traiter(serveur(), corps())[0] === 200);
}
$r = $h->traiter(serveur(), corps());
verifier('4e envoi en 10 min : 429 + Retry-After', $r[0] === 429 && (int) $r[2]['Retry-After'] > 0);
verifier('autre adresse IP non bloquée', $h->traiter(serveur(['REMOTE_ADDR' => '198.51.100.9']), corps())[0] === 200);
verifier('4 e-mails envoyés au total', count($envois) === 4);
verifier('téléphone absent noté « — »', str_contains($envois[0]['text'], "Téléphone : —\n"));
$h->traiter(serveur(['REMOTE_ADDR' => '198.51.100.10']), corps(['telephone' => "\u{A0}06\u{202F}00 00 00 00\u{A0}", 'demande' => 'Intégrer']));
verifier('téléphone et besoin transmis', str_contains($envois[4]['text'], "Téléphone : 06 00 00 00 00\nBesoin : Intégrer\n"));

// Limites par jour : 10 par adresse IP, 50 au total (R10). Même base, heure avancée à la main.
$jour = static function (PDO $db): callable {
    return static fn (int $t, string $ip): int => script($db, 200, t: $t)->traiter(serveur(['REMOTE_ADDR' => $ip]), corps(['jeton' => jeton(8000, $t)]))[0];
};
$envoi = $jour(ContactHandler::ouvrir(':memory:'));
$statuts = [];
for ($i = 0; $i < 10; $i++) $statuts[] = $envoi(1_000_000 + $i * 700, '203.0.113.7');
verifier('10 envois espacés dans la journée acceptés', array_unique($statuts) === [200]);
verifier('11e envoi de la journée depuis la même adresse : 429', $envoi(1_007_000, '203.0.113.7') === 429);
verifier('de nouveau accepté 24 h après le premier', $envoi(1_086_401, '203.0.113.7') === 200);
$envoi = $jour(ContactHandler::ouvrir(':memory:'));
$statuts = [];
for ($i = 0; $i < 50; $i++) $statuts[] = $envoi(1_000_000, "198.51.100.$i");
verifier('50 envois au total acceptés', array_unique($statuts) === [200]);
verifier('51e envoi de la journée, autre adresse : 429', $envoi(1_000_000, '198.51.100.200') === 429);

// Place réservée avant l'envoi : une requête arrivée pendant l'appel à Resend voit déjà la précédente
$envois = $statuts = [];
$db = ContactHandler::ouvrir(':memory:');
$h = null;
$h = script($db, function () use (&$h, &$envois, &$statuts) {
    verifier('aucune transaction ouverte pendant l\'appel à Resend', !$GLOBALS['db']->inTransaction() && $GLOBALS['db']->exec('BEGIN IMMEDIATE') !== false && $GLOBALS['db']->exec('COMMIT') !== false);
    if (count($envois) < 12) $statuts[] = $h->traiter(serveur(), corps())[0];
    return 200;
}, $envois);
$statuts[] = $h->traiter(serveur(), corps())[0];
verifier('requêtes imbriquées : 3 envois, puis 429', count($envois) === 3 && array_count_values($statuts) == [200 => 3, 429 => 1]);

// IPv6 : un réseau /64 compte comme une seule adresse
verifier('même /64 regroupé', ContactHandler::reseau('2001:db8:1:2::1') === ContactHandler::reseau('2001:DB8:1:2:ffff:ffff:ffff:ffff'));
verifier('/64 voisin distinct', ContactHandler::reseau('2001:db8:1:2::1') !== ContactHandler::reseau('2001:db8:1:3::1'));
verifier('IPv4 inchangée, même écrite en IPv6', ContactHandler::reseau('203.0.113.7') === '203.0.113.7' && ContactHandler::reseau('::ffff:203.0.113.7') === '203.0.113.7');
$envois = [];
$h = script(ContactHandler::ouvrir(':memory:'), 200, $envois);
for ($i = 1; $i <= 20; $i++) $r = $h->traiter(serveur(['REMOTE_ADDR' => "2001:db8:1:2::$i"]), corps());
verifier('20 adresses du même /64 : 3 envois, puis 429', count($envois) === 3 && $r[0] === 429);
verifier('autre /64 non bloqué', $h->traiter(serveur(['REMOTE_ADDR' => '2001:db8:1:3::1']), corps())[0] === 200);

// Données gardées : ni IP, ni nom, ni e-mail, ni message ; empreinte du message effacée après 2 h, ligne après 24 h
$db = ContactHandler::ouvrir(':memory:');
$db->exec('CREATE TABLE demandes (empreinte TEXT NOT NULL, t INTEGER NOT NULL)');
script($db)->traiter(serveur(), corps());
$ligne = $db->query('SELECT * FROM envois')->fetch(PDO::FETCH_ASSOC);
verifier('empreinte HMAC et non IP en clair', $ligne['empreinte'] === hash_hmac('sha256', '203.0.113.7', $config['cle_hmac']));
verifier('aucune donnée du visiteur en clair', !preg_match('/203\.0\.113\.7|Camille|example|Bonjour/i', json_encode($ligne)));
verifier('ancienne table effacée', $db->query("SELECT COUNT(*) FROM sqlite_master WHERE name = 'demandes'")->fetchColumn() == 0);
$visite = fn (int $t) => script($db, t: $t)->traiter(serveur(), '{"action":"jeton"}')[0];
$visite(T + 7200);
verifier('empreinte du message gardée 2 h', $db->query('SELECT contenu FROM envois')->fetchColumn() !== '');
$visite(T + 7201);
verifier('puis effacée à la visite suivante', $db->query('SELECT contenu FROM envois')->fetchColumn() === '');
$visite(T + 86401);
verifier('ligne effacée après 24 h, sans attendre un message', $db->query('SELECT COUNT(*) FROM envois')->fetchColumn() == 0);

// Resend refuse (4xx) : rien n'est parti ; même message renvoyé avec la même clé, 3 essais au plus
$db = ContactHandler::ouvrir(':memory:');
$envois = $journal = [];
$a = jeton();
$h = script($db, 422, $envois, $journal);
verifier('refus de Resend : 502 « envoi »', $h->traiter(serveur(), corps(['jeton' => $a])) === [502, ['erreur' => 'envoi'], []]);
verifier('journal technique sans donnée personnelle', $journal === ['resend:422']);
verifier('nouvel essai accepté après le rétablissement', script($db, 200, $envois)->traiter(serveur(), corps(['jeton' => $a]))[0] === 200 && $envois[0]['cle'] === $envois[1]['cle']);
$envois = [];
$h = script(ContactHandler::ouvrir(':memory:'), 422, $envois);
for ($i = 0; $i < 100; $i++) $r = $h->traiter(serveur(), corps(['jeton' => $a]));
verifier('panne, même jeton : 3 appels à Resend au plus', count($envois) === 3 && $r[0] === 429);
$envois = [];
for ($i = 0; $i < 100; $i++) $r = script($db, 422, $envois)->traiter(serveur(['REMOTE_ADDR' => '198.51.100.1']), corps());
verifier('panne, jetons différents : quota par adresse appliqué', count($envois) === 3 && $r[0] === 429);
$db = ContactHandler::ouvrir(':memory:');
for ($i = 0; $i < 60; $i++) script($db, 422)->traiter(serveur(['REMOTE_ADDR' => "198.51.100.$i"]), corps());
verifier('60 refus de Resend : formulaire non fermé aux autres', script($db)->traiter(serveur(), corps())[0] === 200);

// Réponse incertaine (0 : délai dépassé, 409 : conflit, 5xx) : jamais un succès, et nouvel essai avec la même clé
foreach ([0, 302, 408, 409, 500, 503] as $statut) {
    $db = ContactHandler::ouvrir(':memory:');
    $envois = [];
    $a = jeton();
    verifier("Resend $statut : 502 « incertain »", script($db, $statut, $envois)->traiter(serveur(), corps(['jeton' => $a])) === [502, ['erreur' => 'incertain'], []]);
    verifier("Resend $statut : nouvel essai avec la même clé", script($db, 200, $envois)->traiter(serveur(), corps(['jeton' => $a]))[0] === 200 && $envois[0] === $envois[1]);
}
$envois = [];
$h = script(ContactHandler::ouvrir(':memory:'), 0, $envois);
for ($i = 0; $i < 5; $i++) $r = $h->traiter(serveur(), corps(['jeton' => $a]));
verifier('toujours incertain après 3 essais : 409, sans autre appel', count($envois) === 3 && $r === [409, ['erreur' => 'incertain'], []]);

// Doute conservé : un premier essai incertain est peut-être parti, même si le suivant est refusé
$db = ContactHandler::ouvrir(':memory:');
$envois = [];
script($db, 0, $envois)->traiter(serveur(), corps(['jeton' => $a]));
for ($i = 0; $i < 3; $i++) {
    verifier('incertain puis refus de Resend : reste incertain (' . ($i + 1) . ')', script($db, 422, $envois)->traiter(serveur(), corps(['jeton' => $a]))[1] === ['erreur' => 'incertain']);
}
verifier('incertain puis refus : 3 appels, même clé et même contenu', count($envois) === 3 && $envois[0] === $envois[1] && $envois[1] === $envois[2]);
$db = ContactHandler::ouvrir(':memory:');
script($db, 0)->traiter(serveur(), corps(['jeton' => $a]));
for ($i = 0; $i < 50; $i++) script($db)->traiter(serveur(['REMOTE_ADDR' => "198.51.100.$i"]), corps());
$envois = [];
verifier('incertain puis contenu modifié : 403, sans appel', script($db, 200, $envois)->traiter(serveur(), corps(['jeton' => $a, 'nom' => 'Autre'])) === [403, ['erreur' => 'jeton'], []] && $envois === []);
verifier('incertain puis quota global atteint : sa place est déjà comptée, nouvel essai possible', script($db)->traiter(serveur(['REMOTE_ADDR' => '198.51.100.200']), corps())[0] === 429 && script($db, 200, $envois)->traiter(serveur(), corps(['jeton' => $a]))[0] === 200);

// PHP arrêté en plein envoi : place gardée 30 s, puis nouvel essai avec la même clé
$db = ContactHandler::ouvrir(':memory:');
$envois = [];
try {
    script($db, fn () => throw new RuntimeException('arrêt'), $envois)->traiter(serveur(), corps(['jeton' => $a]));
} catch (RuntimeException) {
}
verifier('envoi en cours : 409 « incertain »', script($db, 200, $envois, t: T + 29)->traiter(serveur(), corps(['jeton' => $a])) === [409, ['erreur' => 'incertain'], []] && count($envois) === 1);
verifier('réservation abandonnée reprise après 30 s', script($db, 200, $envois, t: T + 30)->traiter(serveur(), corps(['jeton' => $a]))[0] === 200 && $envois[0] === $envois[1]);

// Base inutilisable : exception (500 dans contact.php), rien n'est envoyé ; le quota n'est jamais ignoré
$db = ContactHandler::ouvrir(':memory:');
$db->exec('PRAGMA query_only = ON');
$envois = [];
$exception = false;
try {
    script($db, 200, $envois)->traiter(serveur(), corps());
} catch (PDOException) {
    $exception = true;
}
verifier('base en lecture seule : aucun envoi', $exception && $envois === []);

echo "\n" . ($total - $echecs) . "/$total vérifications réussies\n";
exit($echecs === 0 ? 0 : 1);
