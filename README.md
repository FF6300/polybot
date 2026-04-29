# PolyBot

PolyBot est un bot Polymarket en TypeScript avec dashboard web. Le projet demarre en **SIMULATION uniquement** et reste utilisable sans cle privee grace aux donnees publiques Polymarket et aux mocks integres.

## Stack

- Backend: Node.js, TypeScript, Express, WebSocket
- Frontend: React, Vite, TailwindCSS
- DB: SQLite via `sql.js`, avec `DATABASE_URL` prepare pour un futur adaptateur PostgreSQL
- Process H24: PM2
- SDK trading: `@polymarket/clob-client-v2`

## Installation locale

```bash
npm install
cp .env.example .env
npm run dev
```

Dashboard: `http://localhost:5173`

API: `http://localhost:4000`

Healthcheck: `http://localhost:4000/health`

## Configuration .env

Le mode par defaut est volontairement:

```env
MODE=SIMULATION
CONFIRM_REAL_TRADING=false
COPY_TRADING_REAL_ENABLED=false
```

Les secrets restent uniquement dans `.env`:

```env
PRIVATE_KEY=
WALLET_ADDRESS=
```

La cle privee n'est jamais renvoyee par l'API ni affichee dans le dashboard.

## Lancement simulation

```bash
npm run dev
```

Ou separement:

```bash
npm run dev -w backend
npm run dev -w frontend
```

Le backend scanne les marches actifs toutes les 5 secondes, stocke des snapshots de prix et diffuse les mises a jour via WebSocket. Si les APIs Polymarket ne repondent pas, le dashboard affiche des donnees mock.

## Demarrage propre pour debutant Windows

1. Ouvrir PowerShell.
2. Aller dans le dossier du projet:

```powershell
cd C:\Users\flori\Desktop\Polybot
```

3. Installer les dependances si ce n'est pas deja fait:

```powershell
npm.cmd install
```

4. Creer le fichier `.env` si absent:

```powershell
Copy-Item .env.example .env
```

5. Lancer PolyBot:

```powershell
npm.cmd run dev
```

6. Ouvrir:

```text
http://localhost:5173
```

7. Verifier l'API:

```powershell
Invoke-RestMethod http://localhost:4000/health
Invoke-RestMethod http://localhost:4000/api/realtime/status
Invoke-RestMethod http://localhost:4000/api/debug/db
```

Resultat attendu:

- `ok: true`
- `api: CONNECTED`
- `ws: LIVE`
- DB `readable: true` et `writable: true`

Si le port 4000 est deja pris:

```powershell
Get-NetTCPConnection -LocalPort 4000 -State Listen
Stop-Process -Id <PID> -Force
```

Puis relancer:

```powershell
cd C:\Users\flori\Desktop\Polybot
npm.cmd run dev
```

## Fonctionnement continu

PolyBot doit tourner avec un seul process backend qui ecrit dans la DB SQLite locale.

Le serveur API gere deja en continu:

- scan des marches Polymarket
- WebSocket local vers le frontend
- heartbeat portfolio toutes les 5 secondes
- fallback si Polymarket ou la DB a une erreur temporaire
- discovery traders periodique

Important avec SQLite local:

- ne lancez pas plusieurs backend PolyBot en meme temps
- ne lancez pas `npm run worker` en parallele du backend sur la meme DB
- utilisez PM2 pour garder le backend redemarre automatiquement

Diagnostic utile:

```powershell
Invoke-RestMethod http://localhost:4000/api/debug/db
```

Si la DB simulation locale est corrompue et que vous acceptez de repartir sur une simulation propre:

```powershell
npm.cmd run db:reset:simulation
```

Cette commande sauvegarde l'ancien fichier si necessaire et ne touche pas au mode reel.

## Connecter un vrai wallet Polymarket sans activer le trading reel

PolyBot peut connaitre votre wallet Polymarket via `.env`, tout en restant en simulation.

1. Stopper PolyBot.
2. Ouvrir:

```text
C:\Users\flori\Desktop\Polybot\.env
```

3. Mettre votre adresse publique Polygon/Polymarket:

```env
WALLET_ADDRESS=0xVotreAdresseWallet
```

4. Garder ces valeurs pour rester sans risque:

```env
MODE=SIMULATION
CONFIRM_REAL_TRADING=false
COPY_TRADING_REAL_ENABLED=false
```

5. Relancer:

```powershell
cd C:\Users\flori\Desktop\Polybot
npm.cmd run dev
```

6. Aller sur la page `Wallet`.

Vous devez voir le wallet masque, par exemple:

```text
0x1234...abcd
```

### Ajouter une cle privee

Ne mettez une cle privee que sur une machine que vous controlez vraiment.

```env
PRIVATE_KEY=votre_cle_privee
```

La cle privee:

- reste dans `.env`
- n'est jamais affichee dans le dashboard
- n'est pas renvoyee par l'API

Meme avec une cle privee, le trading reel reste bloque tant que:

```env
MODE=REAL
CONFIRM_REAL_TRADING=true
COPY_TRADING_REAL_ENABLED=true
```

ne sont pas tous actifs. Pour l'instant, gardez `MODE=SIMULATION`.

## Scripts utiles

```bash
npm run build
npm run start
npm run bot
npm run worker
npm run backtest
npm run pm2:start
npm run pm2:stop
npm run pm2:logs
```

## Installation VPS Ubuntu

```bash
sudo apt update
sudo apt install -y curl git build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
git clone <repo> polybot
cd polybot
npm install
cp .env.example .env
npm run build
npm run pm2:start
pm2 save
pm2 startup
```

Ouvrir les ports selon votre reverse proxy:

- API: `4000`
- Dashboard preview: `4173`

En production, placez Nginx ou Caddy devant l'API et le dashboard.

### Deploiement VPS pas a pas

1. Se connecter au VPS:

```bash
ssh root@IP_DU_VPS
```

2. Installer Node.js et PM2:

```bash
sudo apt update
sudo apt install -y curl git build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
node -v
npm -v
pm2 -v
```

3. Recuperer PolyBot:

```bash
git clone <URL_DU_REPO> polybot
cd polybot
```

Si vous n'utilisez pas Git, copiez le dossier PolyBot sur le VPS puis entrez dedans.

4. Installer:

```bash
npm install
cp .env.example .env
```

5. Editer `.env`:

```bash
nano .env
```

Configuration sure pour commencer:

```env
NODE_ENV=production
PORT=4000
FRONTEND_ORIGIN=http://IP_DU_VPS:4173
MODE=SIMULATION
CONFIRM_REAL_TRADING=false
COPY_TRADING_REAL_ENABLED=false
WALLET_ADDRESS=0xVotreWallet
PRIVATE_KEY=
DATABASE_URL=file:./data/polybot.sqlite
```

6. Builder:

```bash
npm run build
```

7. Lancer H24 avec PM2:

```bash
npm run pm2:start
pm2 status
pm2 logs
pm2 save
```

8. Activer le redemarrage apres reboot:

```bash
pm2 startup
```

PM2 affiche une commande a copier/coller. Executez-la, puis:

```bash
pm2 save
```

9. Tester:

```bash
curl http://localhost:4000/health
curl http://localhost:4000/api/realtime/status
curl http://localhost:4000/api/debug/db
```

10. Ouvrir le dashboard:

```text
http://IP_DU_VPS:4173
```

Pour un vrai domaine, utilisez Nginx ou Caddy en reverse proxy.

### Commandes PM2 utiles

```bash
pm2 status
pm2 logs polybot-api
pm2 restart polybot-api
pm2 stop polybot-api
pm2 delete polybot-api
```

## Securite mode reel

PolyBot bloque tout ordre reel si une seule condition manque:

```text
MODE === REAL
CONFIRM_REAL_TRADING === true
COPY_TRADING_REAL_ENABLED === true
confirmation explicite par action === true
```

Les limites de risque sont verifiees avant execution:

- perte journaliere max
- limite par trade
- limite par trader copie
- limite par marche
- slippage max
- score minimum pour copier
- arret d'urgence

Le mode reel contient un adaptateur volontairement non arme. Il faudra auditer les credentials, la confirmation UI et la signature avant de connecter l'envoi d'ordres reels.

## Ajouter un trader

Depuis le dashboard:

1. Ouvrir `Copy Trading`
2. Coller un wallet
3. Cliquer `Add Trader`
4. Choisir allocation fixe ou proportionnelle
5. Activer le trader, puis `Start Copy Trading`

API equivalente:

```bash
curl -X POST http://localhost:4000/api/traders/add \
  -H "Content-Type: application/json" \
  -d '{"wallet":"0x...","allocationMode":"FIXED","allocationValue":10}'
```

## Lancer un backtest

Dashboard:

1. Ouvrir `Backtesting`
2. Choisir `strategy` ou `trader`
3. Choisir periode, capital initial, allocation
4. Cliquer `Run Backtest`

CLI:

```bash
npm run backtest -- strategy threshold 30D
npm run backtest -- trader 0xYourWallet 90D
```

API:

```bash
curl -X POST http://localhost:4000/api/backtest/run \
  -H "Content-Type: application/json" \
  -d '{"targetType":"strategy","targetId":"threshold","period":"30D","initialCapital":1000,"allocationMode":"FIXED","allocationValue":10,"slippageBps":100}'
```

## Utiliser Discovery

La page `Discover Traders` classe les traders avec le scoring suivant:

- performance: 30%
- regularite: 25%
- drawdown faible: 20%
- volume suffisant: 10%
- diversification: 10%
- historique: 5%

Recommandations:

- 85-100: excellent
- 70-84: interessant
- 55-69: a surveiller
- 0-54: eviter

Le score penalise les gros gains isoles, historiques trop courts, drawdowns eleves, pertes recentes, concentration excessive, volume faible et resultats irreguliers.

## Structure

```text
backend/src/services/polymarket
backend/src/trading
backend/src/strategies
backend/src/backtest
backend/src/copyTrading
backend/src/discovery
backend/src/api
frontend/src/components
frontend/src/pages
```

## Routes REST principales

- `GET /api/dashboard`
- `GET /api/markets`
- `GET /api/positions`
- `GET /api/activity`
- `GET /api/traders`
- `POST /api/traders/add`
- `POST /api/traders/remove`
- `POST /api/copy/start`
- `POST /api/copy/stop`
- `POST /api/copy/start/:wallet`
- `POST /api/copy/stop/:wallet`
- `GET /api/discovery/suggestions`
- `GET /api/discovery/report/:wallet`
- `POST /api/backtest/run`
- `POST /api/emergency-stop`
- `GET /api/settings`
- `POST /api/settings`

WebSocket: `ws://localhost:4000/ws`
