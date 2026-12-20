# Uta · 歌

Jeu privé pour apprendre les kana, les kanji et du vocabulaire japonais avec des chansons (openings d’animé,
vocaloid…). Chaque chanson se joue vers par vers : on retranscrit la ligne en romaji, puis on voit la
correction, la lecture en furigana, la traduction et le vocabulaire du vers.

SvelteKit 2 (Svelte 5), SQLite, design système de Last Fragment.

## Le jeu

| Mode   | Ce qu’on voit                                   | Ce qu’on tape |
| ------ | ----------------------------------------------- | ------------- |
| Romaji | la ligne en romaji avec des mots cachés (écoute) | la ligne en romaji |
| Kana   | la ligne en hiragana / katakana                 | la ligne en romaji |
| Kanji  | la ligne telle qu’elle est écrite               | la ligne en romaji (clavier kana activé par défaut) |

| Difficulté | Musique du vers | Voix | Traduction | Multiplicateur |
| ---------- | --------------- | ---- | ---------- | -------------- |
| Facile     | oui             | oui  | oui        | ×1             |
| Moyen      | non             | oui  | oui        | ×1,5           |
| Difficile  | non             | non  | non        | ×2             |

Après chaque réponse, la musique et la voix restent disponibles. Un vers vaut 100 points × mode (Romaji ×1,
Kana ×2, Kanji ×3) × difficulté ; la précision est la moyenne des vers. Le meilleur score et la meilleure
précision de chaque joueur sont gardés par chanson, mode et difficulté, avec un classement entre amis.

La réponse est comparée après normalisation : « shi » = « si », « tsu » = « tu », voyelles longues écrites
librement (ou, oo, ō), ponctuation et espaces ignorés, particules は/を/へ acceptées en « wa/o/e » comme en
« ha/wo/he ». Le **clavier kana** (bouton あ) transforme ce qu’on tape en romaji en hiragana pendant la frappe.

## D’où viennent les données

- **Paroles horodatées** : [LRCLIB](https://lrclib.net), base libre et gratuite. La recherche n’affiche que
  les chansons dont les paroles sont en japonais et calées ligne par ligne.
- **Lectures et romaji** : dictionnaire [kuromoji](https://github.com/takuyaa/kuromoji.js) + [wanakana](https://wanakana.com),
  installés avec le site, sans API. Le dictionnaire se trompe parfois sur les lectures poétiques : elles se
  corrigent dans les réglages de la chanson.
- **Traduction et vocabulaire** : API Gemini (offre gratuite), un seul appel par chanson, plafonné par jour.
- **Musique** : lecteur YouTube intégré, qui joue seulement le passage du vers. Vidéo trouvée automatiquement
  avec une clé YouTube Data API (facultatif), sinon lien à coller. Un décalage par chanson recale la vidéo.
- **Voix** : générée sur le serveur par Google Cloud Text-to-Speech (voix WaveNet, 4 millions de caractères
  gratuits par mois, plafond quotidien `TTS_DAILY_CHARS`), une fois par vers puis gardée en MP3. Sans clé,
  la voix japonaise du navigateur prend le relais.

Une chanson est préparée une seule fois, par le premier joueur qui la choisit, puis gardée en base.

## Développer

```sh
npm install
cp .env.example .env   # JWT_SECRET et INVITE_CODE au minimum
npm run dev
npm test               # tests unitaires
npm run check          # types
```

La base est créée seule dans `data/uta.db`. Le premier compte inscrit est admin (il peut supprimer des chansons).

## Déployer (VPS, Docker + Caddy)

```sh
git clone https://github.com/Axcerii/uta.git /srv/uta && cd /srv/uta
cp .env.example .env && nano .env      # JWT_SECRET (openssl rand -base64 48), INVITE_CODE, GEMINI_API_KEY
docker compose up -d --build
docker compose ps                      # attendre « healthy »
```

1. DNS : enregistrement `A` `uta` → IP du VPS dans la zone `lastfragment.fr`.
2. Caddy : ajouter le bloc de [`docker/caddy-uta.caddyfile`](docker/caddy-uta.caddyfile) au Caddyfile, puis
   `caddy reload` (ou `docker exec <caddy> caddy reload --config /etc/caddy/Caddyfile`). Si Caddy tourne dans
   un conteneur sans `network_mode: host`, remplacer `127.0.0.1:3020` par `host.docker.internal:3020` (avec
   `extra_hosts: ["host.docker.internal:host-gateway"]`) ou relier les deux réseaux Docker.
3. Mise à jour : `git pull && docker compose up -d --build && docker image prune -f`.

**Place sur le disque** : l’image fait environ 300 Mo, la base quelques Mo (une chanson ≈ 50 Ko). Les journaux
Docker sont plafonnés à 3 Mo. `docker image prune -f` après chaque mise à jour libère les anciennes images ;
`docker builder prune -f` vide le cache de construction.

**Sécurité** : le conteneur tourne sans privilèges, en lecture seule, plafonné à 0,5 CPU et 384 Mo ; il n’écoute
que sur `127.0.0.1`. Rien à ouvrir dans le pare-feu à part 80/443 pour Caddy. Inscription uniquement avec le
code d’invitation, tentatives de connexion limitées, mots de passe en bcrypt, session JWT en cookie `httpOnly`.

### Sauvegardes

```sh
docker/backup-db.sh                    # copie à chaud dans backups/, garde les 14 dernières
crontab -e                             # 17 4 * * * /srv/uta/docker/backup-db.sh
```

Restaurer : `gunzip -k backups/uta-….db.gz`, `docker compose down`, puis copier le fichier dans le volume
(`docker run --rm -v uta_uta_data:/data -v "$PWD/backups:/b" alpine cp /b/uta-….db /data/uta.db`) et
`docker compose up -d`.
