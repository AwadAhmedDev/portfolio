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
function corps(array $plus = []): string
{
    return json_encode($plus + ['nom' => 'Camille', 'email' => 'camille@example.org', 'demande' => '', 'message' => 'Bonjour, je souhaite créer une application.', 'accord' => true, 'site_web' => '', 'duree' => 8000]);
}
function nouveau(array $config, int $statutResend = 200, ?array &$envois = null, ?array &$journal = null, int $t = 1_000_000): ContactHandler
{
    $envois = [];
    $journal = [];
    $db = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    return new ContactHandler($config, $db, function (array $e) use (&$envois, $statutResend) { $envois[] = $e; return $statutResend; }, function (string $c) use (&$journal) { $journal[] = $c; }, $t);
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
verifier('envoi trop rapide : 200 neutre', $h->traiter(serveur(), corps(['duree' => 1200]))[0] === 200);
verifier('aucun e-mail envoyé aux robots', count($envois) === 0);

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
$jour = static function (PDO $db) use ($config): callable {
    return static fn (int $t, string $ip): int => (new ContactHandler($config, $db, fn () => 200, fn () => null, $t))->traiter(serveur(['REMOTE_ADDR' => $ip]), corps())[0];
};
$envoi = $jour(new PDO('sqlite::memory:'));
$statuts = [];
for ($i = 0; $i < 10; $i++) $statuts[] = $envoi(1_000_000 + $i * 700, '203.0.113.7');
verifier('10 envois espacés dans la journée acceptés', array_unique($statuts) === [200]);
verifier('11e envoi de la journée depuis la même adresse : 429', $envoi(1_007_000, '203.0.113.7') === 429);
verifier('de nouveau accepté 24 h après le premier', $envoi(1_086_401, '203.0.113.7') === 200);
$envoi = $jour(new PDO('sqlite::memory:'));
$statuts = [];
for ($i = 0; $i < 50; $i++) $statuts[] = $envoi(1_000_000, "198.51.100.$i");
verifier('50 envois au total acceptés', array_unique($statuts) === [200]);
verifier('51e envoi de la journée, autre adresse : 429', $envoi(1_000_000, '198.51.100.200') === 429);

// IP jamais stockée en clair
$db = new PDO('sqlite::memory:');
$h = new ContactHandler($config, $db, fn () => 200, fn () => null, 1_000_000);
$h->traiter(serveur(), corps());
$stocke = $db->query('SELECT empreinte FROM demandes')->fetchColumn();
verifier('empreinte HMAC et non IP en clair', $stocke === hash_hmac('sha256', '203.0.113.7', $config['cle_hmac']) && !str_contains((string) $stocke, '203.0.113.7'));

// Échec de Resend : 502, journal sans donnée personnelle
$h = nouveau($config, 500, $envois, $journal);
$r = $h->traiter(serveur(), corps());
verifier('Resend en erreur : 502', $r[0] === 502);
verifier('journal technique sans donnée personnelle', $journal === ['resend:500']);

echo "\n" . ($total - $echecs) . "/$total vérifications réussies\n";
exit($echecs === 0 ? 0 : 1);
