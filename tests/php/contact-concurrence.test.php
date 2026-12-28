<?php
declare(strict_types=1);

// Vrais processus PHP simultanés sur une même base (architecture.md §6.1) : php tests/php/contact-concurrence.test.php
// Faux envoi seulement : chaque « e-mail » est une ligne dans un fichier temporaire.
define('PORTFOLIO_ENTREE', true);
require __DIR__ . '/../../public/_app/ContactHandler.php';

const PROCESSUS = 20;
$config = ['origine' => 'https://portfolio.example', 'cle_hmac' => str_repeat('k', 32)];
$serveur = fn (string $ip) => ['REQUEST_METHOD' => 'POST', 'HTTP_ORIGIN' => $config['origine'], 'CONTENT_TYPE' => 'application/json', 'REMOTE_ADDR' => $ip];
$corps = fn (string $jeton) => json_encode(['nom' => 'Camille', 'email' => 'camille@example.org', 'message' => 'Bonjour, je souhaite créer une application.', 'accord' => true, 'site_web' => '', 'jeton' => $jeton]);
$ms = fn () => (int) (microtime(true) * 1000);

// Processus enfant : dossier, adresse IP, jeton. Attend le signal commun, puis envoie.
if ($argc === 4) {
    [, $dossier, $ip, $jeton] = $argv;
    $db = ContactHandler::ouvrir("$dossier/contact.sqlite");
    $envoyer = function (array $e) use ($dossier): int {
        usleep(300_000); // Resend lent : les autres arrivent pendant l'appel
        file_put_contents("$dossier/envois.txt", $e['cle'] . "\n", FILE_APPEND | LOCK_EX);
        return 200;
    };
    touch("$dossier/pret-" . getmypid());
    $limite = microtime(true) + 60;
    while (!is_file("$dossier/depart") && microtime(true) < $limite) {
        usleep(1000);
        clearstatcache();
    }
    echo (new ContactHandler($config, $db, $envoyer, fn () => null, $ms()))->traiter($serveur($ip), $corps($jeton))[0];
    exit(0);
}

$jeton = fn () => (new ContactHandler($config, ContactHandler::ouvrir(':memory:'), fn () => 200, fn () => null, $ms() - 5000))
    ->traiter($serveur('203.0.113.7'), '{"action":"jeton"}')[1]['jeton'];

/**
 * @param callable(int): array{0: string, 1: string} $requete adresse IP et jeton du processus n
 * @return array{0: array<int, int>, 1: int} nombre de réponses par statut, nombre d'envois
 */
function lancer(callable $requete, int $dejaEnvoyes = 0): array
{
    global $config, $serveur, $corps, $jeton, $ms;
    $dossier = sys_get_temp_dir() . '/contact-' . bin2hex(random_bytes(8));
    mkdir($dossier, 0700);
    for ($i = 0; $i < $dejaEnvoyes; $i++) {
        $db ??= ContactHandler::ouvrir("$dossier/contact.sqlite");
        (new ContactHandler($config, $db, fn () => 200, fn () => null, $ms()))->traiter($serveur("192.0.2.$i"), $corps($jeton()));
    }
    $db = null;
    $processus = [];
    for ($i = 0; $i < PROCESSUS; $i++) {
        $p = proc_open([PHP_BINARY, __FILE__, $dossier, ...$requete($i)], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $tubes);
        $processus[] = [$p, $tubes];
    }
    $limite = microtime(true) + 45;
    while (count(glob("$dossier/pret-*") ?: []) < PROCESSUS && microtime(true) < $limite) usleep(10_000);
    touch("$dossier/depart");
    $reponses = [];
    foreach ($processus as [$p, $tubes]) {
        $reponses[] = stream_get_contents($tubes[1]) ?: 'erreur : ' . substr((string) stream_get_contents($tubes[2]), 0, 200);
        proc_close($p);
    }
    $envois = is_file("$dossier/envois.txt") ? count(file("$dossier/envois.txt")) : 0;
    foreach (glob("$dossier/*") ?: [] as $f) unlink($f);
    rmdir($dossier);
    $parStatut = array_count_values($reponses);
    ksort($parStatut);
    return [$parStatut, $envois];
}

$echecs = 0;
function verifier(string $nom, array $obtenu, bool $condition): void
{
    global $echecs;
    if (!$condition) $echecs++;
    echo ($condition ? 'OK    ' : 'ÉCHEC ') . "$nom : " . json_encode($obtenu) . "\n";
}

[$r, $n] = lancer(fn () => ['203.0.113.7', $jeton()]);
verifier('même adresse : 3 envois au plus', [$r, $n], $r === [200 => 3, 429 => 17] && $n === 3);
[$r, $n] = lancer(fn ($i) => ["2001:db8:1:2::$i", $jeton()]);
verifier('même réseau IPv6 /64 : 3 envois au plus', [$r, $n], $r === [200 => 3, 429 => 17] && $n === 3);
[$r, $n] = lancer(fn ($i) => ["198.51.100.$i", $jeton()], 45);
verifier('45 envois déjà faits, adresses différentes : 5 de plus, 50 au total', [$r, $n], $r === [200 => 5, 429 => 15] && $n === 5);
$unique = $jeton();
[$r, $n] = lancer(fn () => ['203.0.113.7', $unique]);
// Les autres reçoivent 409 pendant l'envoi, ou 200 s'ils passent après : le message est alors vraiment parti.
verifier('même jeton : un seul envoi', [$r, $n], $n === 1 && array_diff(array_keys($r), [200, 409]) === []);

exit($echecs === 0 ? 0 : 1);
