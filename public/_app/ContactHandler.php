<?php
declare(strict_types=1);

// Logique du formulaire de contact (architecture.md §6.1). Incluse uniquement par /contact.php.
if (!defined('PORTFOLIO_ENTREE')) {
    http_response_code(404);
    exit;
}

final class ContactHandler
{
    public const TAILLE_MAX = 16384;
    public const DEMANDES = ['Construire', 'Corriger', 'Optimiser', 'Automatiser', 'Intégrer', 'Renforcer', 'Autre'];
    // Choix du formulaire d'avant le 28/12/2026, reçus « Autre » : une page restée ouverte peut encore les envoyer.
    // shortcut: utile aux seuls onglets ouverts avant la mise en ligne ; à retirer un mois après.
    public const ANCIENNES_DEMANDES = ['Projet freelance', "Offre d'emploi"];
    // 8 à 15 chiffres, avec espaces, points, tirets ou parenthèses. Même règle dans lib/validation.ts.
    public const TELEPHONE = '/^\(?\+?(?:[ .()-]*[0-9]){8,15}[ .()-]*$/D';
    // Caractères invisibles : ils ne comptent pas comme du texte. Même liste dans lib/validation.ts.
    public const INVISIBLES = '/[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2069}\x{FEFF}]/u';
    // Seuls caractères retirés d'un e-mail collé ; les autres invisibles le font refuser. Raisons et même liste dans lib/validation.ts.
    public const INVISIBLES_EMAIL = '/[\x{200B}\x{200E}\x{202A}\x{202C}\x{2060}\x{2066}\x{2068}\x{2069}\x{FEFF}]/u';
    // Âge d'un jeton, mesuré par la seule horloge du serveur.
    public const DUREE_MIN_MS = 3000; // même valeur dans lib/validation.ts : le navigateur attend ce délai
    public const DUREE_MAX_MS = 7_200_000;
    // Un même message est présenté à Resend 3 fois au plus. Sans résultat après 30 s, PHP s'est arrêté en plein envoi.
    public const ESSAIS_MAX = 3;
    public const RESERVE_S = 30;
    // Limites validées (décision R10) : [fenêtre en secondes, maximum].
    public const LIMITES_IP = [[600, 3], [86400, 10]];
    public const LIMITE_GLOBALE = [86400, 50];

    /** @var callable(array): int */
    private $envoyer;
    /** @var callable(string): void */
    private $journal;
    private string $cleJeton;

    /**
     * @param array{origine: string, cle_hmac: string} $config
     * @param callable(array): int $envoyer reçoit l'e-mail et sa clé d'idempotence, renvoie le statut HTTP de Resend (0 : pas de réponse)
     * @param callable(string): void $journal écrit une erreur technique (jamais de donnée personnelle)
     */
    public function __construct(
        private array $config,
        private \PDO $db,
        callable $envoyer,
        callable $journal,
        private int $maintenantMs,
    ) {
        $this->envoyer = $envoyer;
        $this->journal = $journal;
        // Clé séparée de celle des adresses IP, dérivée du même secret : rien à ajouter sur le serveur.
        $this->cleJeton = hash_hkdf('sha256', $config['cle_hmac'], 32, 'contact-jeton-v1');
    }

    /** Base des envois. Verrou attendu 5 s au plus (60 s par défaut) ; au-delà, exception : rien n'est envoyé. */
    public static function ouvrir(string $chemin): \PDO
    {
        return new \PDO("sqlite:$chemin", null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_TIMEOUT => 5]);
    }

    /**
     * @param array<string, string> $server  $_SERVER
     * @return array{0: int, 1: array<string, mixed>, 2: array<string, string>}  statut, corps JSON, en-têtes
     */
    public function traiter(array $server, string $corps): array
    {
        if (($server['REQUEST_METHOD'] ?? '') !== 'POST') {
            return [405, ['erreur' => 'methode'], ['Allow' => 'POST']];
        }
        // Origine stricte ; requête sans Origin refusée (décision R10).
        $origine = $server['HTTP_ORIGIN'] ?? '';
        if ($origine === '' || $origine !== $this->config['origine']) {
            return [403, ['erreur' => 'origine'], []];
        }
        $site = $server['HTTP_SEC_FETCH_SITE'] ?? null;
        if ($site !== null && $site !== 'same-origin') {
            return [403, ['erreur' => 'origine'], []];
        }
        $type = strtolower(trim(explode(';', $server['CONTENT_TYPE'] ?? '')[0]));
        if ($type !== 'application/json') {
            return [415, ['erreur' => 'format'], []];
        }
        if ((int) ($server['CONTENT_LENGTH'] ?? 0) > self::TAILLE_MAX || strlen($corps) > self::TAILLE_MAX) {
            return [413, ['erreur' => 'taille'], []];
        }
        $d = json_decode($corps, true);
        if (!is_array($d)) {
            return [400, ['erreur' => 'json'], []];
        }

        // Premier appel du formulaire : un jeton daté et signé. Rien n'est enregistré.
        if (($d['action'] ?? null) === 'jeton') {
            $this->purger();
            return [200, ['jeton' => $this->nouveauJeton()], []];
        }

        // Anti-robots : réponse neutre, rien envoyé ni enregistré.
        // Le formulaire envoie toujours le champ piège, en texte vide : toute autre valeur vient d'un robot.
        if (($d['site_web'] ?? null) !== '') {
            return [200, ['ok' => true], []];
        }
        // Jeton absent, falsifié, trop récent ou expiré : refus clair, car la page peut en demander un autre.
        $jeton = $this->lireJeton($d['jeton'] ?? null);
        if ($jeton === null) {
            return [403, ['erreur' => 'jeton'], []];
        }

        [$champs, $valeurs] = self::valider($d);
        if ($champs !== []) {
            return [422, ['erreur' => 'validation', 'champs' => $champs], []]; // le jeton reste utilisable
        }

        $empreinte = hash_hmac('sha256', self::reseau((string) ($server['REMOTE_ADDR'] ?? '')), $this->config['cle_hmac']);
        $contenu = hash_hmac('sha256', json_encode($valeurs, JSON_THROW_ON_ERROR), $this->cleJeton);
        [$decision, $attente, $doute] = $this->reserver($jeton, $empreinte, $contenu) + [2 => false];
        if ($decision !== 'envoyer') {
            return match ($decision) {
                'envoye' => [200, ['ok' => true], []], // ce message exact est déjà parti : vrai succès, sans second envoi
                'jeton' => [403, ['erreur' => 'jeton'], []],
                'incertain' => [409, ['erreur' => 'incertain'], []],
                'trop' => [429, ['erreur' => 'trop'], ['Retry-After' => (string) $attente]],
            };
        }

        // Hors transaction : un envoi lent ne bloque pas la base.
        $statut = ($this->envoyer)(self::email($valeurs) + ['cle' => "contact-$jeton"]);
        $etat = match (true) {
            $statut >= 200 && $statut < 300 => 'envoye',
            !$doute && $statut >= 400 && $statut < 500 && $statut !== 408 && $statut !== 409 => 'echec', // refusé par Resend : rien n'est parti
            default => 'incertain', // pas de réponse, panne ou conflit, à cet essai ou à un précédent : le message est peut-être parti
        };
        try {
            $this->db->prepare('UPDATE envois SET etat = ? WHERE jeton = ?')->execute([$etat, $jeton]);
        } catch (\PDOException) {
            ($this->journal)('base:resultat'); // la ligne reste « reserve », traitée comme incertaine après 30 s
        }
        if ($etat === 'envoye') {
            return [200, ['ok' => true], []];
        }
        ($this->journal)("resend:$statut");
        return [502, ['erreur' => $etat === 'echec' ? 'envoi' : 'incertain'], []];
    }

    /** Jeton : version, heure du serveur en ms, 128 bits aléatoires, signature. */
    private function nouveauJeton(): string
    {
        $jeton = 'v1.' . $this->maintenantMs . '.' . bin2hex(random_bytes(16));
        return $jeton . '.' . hash_hmac('sha256', $jeton, $this->cleJeton);
    }

    /** @return ?string identifiant unique du jeton, ou null s'il est invalide, trop récent ou expiré */
    private function lireJeton(mixed $jeton): ?string
    {
        if (!is_string($jeton) || !preg_match('/^(v1\.([0-9]{1,15})\.([0-9a-f]{32}))\.([0-9a-f]{64})$/D', $jeton, $m)) return null;
        if (!hash_equals(hash_hmac('sha256', $m[1], $this->cleJeton), $m[4])) return null;
        $age = $this->maintenantMs - (int) $m[2];
        return $age >= self::DUREE_MIN_MS && $age <= self::DUREE_MAX_MS ? $m[3] : null;
    }

    /** Adresse IPv4 entière, ou réseau /64 d'une adresse IPv6 : un seul abonné IPv6 dispose de tout un /64. */
    public static function reseau(string $ip): string
    {
        $octets = @inet_pton($ip);
        if ($octets === false || strlen($octets) !== 16) return $ip;
        if (str_starts_with($octets, str_repeat("\0", 10) . "\xff\xff")) return (string) inet_ntop(substr($octets, 12)); // IPv4 écrite en IPv6
        return inet_ntop(substr($octets, 0, 8) . str_repeat("\0", 8)) . '/64';
    }

    /**
     * Contrôle le jeton et les quotas, puis réserve la place, en une seule transaction : deux requêtes simultanées ne
     * peuvent ni utiliser le même jeton ni dépasser un quota.
     * @return array{0: string, 1: int, 2?: bool} « envoyer », « envoye », « incertain », « jeton » ou « trop », attente en
     * secondes, et vrai si un essai précédent est peut-être parti
     */
    private function reserver(string $jeton, string $empreinte, string $contenu): array
    {
        $this->db->exec('BEGIN IMMEDIATE');
        try {
            $this->db->exec('CREATE TABLE IF NOT EXISTS envois (jeton TEXT PRIMARY KEY, empreinte TEXT NOT NULL, contenu TEXT NOT NULL, etat TEXT NOT NULL, essais INTEGER NOT NULL, t INTEGER NOT NULL)');
            $this->db->exec('CREATE INDEX IF NOT EXISTS envois_t ON envois (t)');
            // shortcut: efface la table d'avant le 28/12/2026 ; ligne à retirer un mois après la mise en ligne.
            $this->db->exec('DROP TABLE IF EXISTS demandes');
            $this->effacerAnciens();
            $decision = $this->decider($jeton, $empreinte, $contenu);
            $this->db->exec('COMMIT');
            return $decision;
        } catch (\Throwable $e) {
            try {
                $this->db->exec('ROLLBACK');
            } catch (\PDOException) {
                // déjà annulée par SQLite
            }
            throw $e;
        }
    }

    /** @return array{0: string, 1: int, 2?: bool} */
    private function decider(string $jeton, string $empreinte, string $contenu): array
    {
        $t = $this->maintenant();
        $q = $this->db->prepare('SELECT contenu, etat, essais, t FROM envois WHERE jeton = ?');
        $q->execute([$jeton]);
        $connu = $q->fetch(\PDO::FETCH_ASSOC);
        $q->closeCursor();
        if ($connu !== false) {
            if (!hash_equals($connu['contenu'], $contenu)) return ['jeton', 0]; // déjà utilisé pour un autre message
            if ($connu['etat'] === 'envoye') return ['envoye', 0];
            if ($connu['etat'] === 'reserve' && (int) $connu['t'] > $t - self::RESERVE_S) return ['incertain', 0]; // envoi en cours
            if ((int) $connu['essais'] >= self::ESSAIS_MAX) {
                return $connu['etat'] === 'echec' ? ['trop', intdiv(self::DUREE_MAX_MS, 1000)] : ['incertain', 0];
            }
        }
        $attente = $this->attenteAvantNouvelleDemande($connu === false ? $empreinte : null, $jeton);
        if ($attente > 0) return ['trop', $attente];
        if ($connu === false) {
            $this->db->prepare("INSERT INTO envois (jeton, empreinte, contenu, etat, essais, t) VALUES (?, ?, ?, 'reserve', 1, ?)")->execute([$jeton, $empreinte, $contenu, $t]);
        } else {
            $this->db->prepare("UPDATE envois SET etat = 'reserve', essais = essais + 1, t = ? WHERE jeton = ?")->execute([$t, $jeton]);
        }
        return ['envoyer', 0, $connu !== false && $connu['etat'] !== 'echec'];
    }

    private function maintenant(): int
    {
        return intdiv($this->maintenantMs, 1000);
    }

    /** À chaque jeton demandé : les empreintes n'attendent pas le prochain message. Aucun verrou d'écriture s'il n'y a rien à effacer. */
    private function purger(): void
    {
        try {
            if ($this->db->query("SELECT 1 FROM sqlite_master WHERE name = 'envois'")->fetchColumn() === false) return;
            $q = $this->db->prepare("SELECT 1 FROM envois WHERE t < ? OR (t < ? AND contenu <> '') LIMIT 1");
            $q->execute($this->limitesConservation());
            $ancien = $q->fetchColumn() !== false;
            $q->closeCursor();
            if ($ancien) $this->effacerAnciens();
        } catch (\PDOException) {
            ($this->journal)('base:purge'); // le jeton est donné quand même
        }
    }

    /** Lignes gardées 24 h (durée des quotas) ; empreinte du message gardée 2 h, car son jeton est alors expiré. */
    private function effacerAnciens(): void
    {
        [$jour, $jeton] = $this->limitesConservation();
        $this->db->prepare('DELETE FROM envois WHERE t < ?')->execute([$jour]);
        $this->db->prepare("UPDATE envois SET contenu = '' WHERE t < ? AND contenu <> ''")->execute([$jeton]);
    }

    /** @return array{0: int, 1: int} */
    private function limitesConservation(): array
    {
        return [$this->maintenant() - 86400, $this->maintenant() - intdiv(self::DUREE_MAX_MS, 1000)];
    }

    /** @return array{0: list<string>, 1: array<string, string>} champs en erreur, valeurs nettoyées */
    public static function valider(array $d): array
    {
        // Bords nettoyés comme trim() en JavaScript, espaces insécables comprises.
        $texte = static fn ($v): string => is_string($v) ? (string) preg_replace('/^[\s\p{Z}\x{FEFF}]+|[\s\p{Z}\x{FEFF}]+$/uD', '', $v) : '';
        $visible = static fn (string $s): string => $texte(preg_replace(self::INVISIBLES, '', $s));
        $nom = $texte($d['nom'] ?? null);
        $email = $texte(preg_replace(self::INVISIBLES_EMAIL, '', $texte($d['email'] ?? null)));
        $telephone = self::nettoyerTelephone($texte($d['telephone'] ?? null));
        $demande = $texte($d['demande'] ?? null);
        if (in_array($demande, self::ANCIENNES_DEMANDES, true)) $demande = 'Autre';
        $message = $texte($d['message'] ?? null);
        $controle = '/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/';
        $e = [];
        if ($visible($nom) === '' || mb_strlen($nom) > 100 || preg_match($controle, $nom)) $e[] = 'nom';
        if ($email === '' || mb_strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) $e[] = 'email';
        if ($telephone !== '' && (mb_strlen($telephone) > 30 || !preg_match(self::TELEPHONE, $telephone))) $e[] = 'telephone';
        if ($demande !== '' && !in_array($demande, self::DEMANDES, true)) $e[] = 'demande';
        if (mb_strlen($visible($message)) < 20 || mb_strlen($message) > 3000) $e[] = 'message';
        if (($d['accord'] ?? null) !== true) $e[] = 'accord';
        return [$e, ['nom' => $nom, 'email' => $email, 'telephone' => $telephone, 'demande' => $demande, 'message' => $message]];
    }

    /** Caractères invisibles retirés, espaces et tirets ramenés à leur forme simple. Même nettoyage dans lib/validation.ts. */
    public static function nettoyerTelephone(string $s): string
    {
        return trim((string) preg_replace(
            [self::INVISIBLES, '/[\t\p{Zs}]/u', '/\p{Pd}/u'],
            ['', ' ', '-'],
            $s,
        ));
    }

    /** Retire tout retour à la ligne (y compris Unicode) et caractère de contrôle : ni en-tête ni fausse ligne ajoutés. */
    public static function surUneLigne(string $s): string
    {
        return trim((string) preg_replace('/[\x00-\x1F\x7F\x{85}\x{2028}\x{2029}]+/u', ' ', $s));
    }

    /** @param array<string, string> $v */
    public static function email(array $v): array
    {
        $nom = self::surUneLigne($v['nom']);
        $sujet = 'Portfolio — ' . ($v['demande'] !== '' ? $v['demande'] : 'Message') . ' — ' . $nom;
        return [
            'subject' => mb_substr(self::surUneLigne($sujet), 0, 150),
            'reply_to' => self::surUneLigne($v['email']),
            'text' => "Nom : {$nom}\nE-mail : {$v['email']}\nTéléphone : " . ($v['telephone'] !== '' ? $v['telephone'] : '—') . "\nBesoin : " . ($v['demande'] !== '' ? $v['demande'] : '—') . "\n\n{$v['message']}\n",
        ];
    }

    /**
     * Quota par adresse : tout message présenté, échecs compris. Quota global : sauf les refus de Resend, qui n'ont rien envoyé.
     * @param ?string $empreinte null pour un nouvel essai du même message, déjà compté pour son adresse
     */
    private function attenteAvantNouvelleDemande(?string $empreinte, string $jeton): int
    {
        $regles = [];
        if ($empreinte !== null) {
            foreach (self::LIMITES_IP as [$fenetre, $max]) $regles[] = [$fenetre, $max, 'empreinte = ?', $empreinte];
        }
        $regles[] = [...self::LIMITE_GLOBALE, "etat <> 'echec' AND jeton <> ?", $jeton];
        foreach ($regles as [$fenetre, $max, $condition, $valeur]) {
            $q = $this->db->prepare("SELECT COUNT(*), MIN(t) FROM envois WHERE t >= ? AND $condition");
            $q->execute([$this->maintenant() - $fenetre, $valeur]);
            [$nb, $premier] = $q->fetch(\PDO::FETCH_NUM);
            $q->closeCursor();
            if ((int) $nb >= $max) {
                return max(1, (int) $premier + $fenetre - $this->maintenant());
            }
        }
        return 0;
    }
}
