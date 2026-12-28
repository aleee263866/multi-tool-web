# Multi-Tool per telefono

[Multi-Tool](https://github.com/aleee263866/multi-tool) in versione web: si apre da un link e si aggiunge alla schermata Home.

- **PDF:** foto in PDF, unisci, pagine (riordina, gira, togli), dividi, alleggerisci, password
- **Trascrivi:** il testo di un video di YouTube, dai suoi sottotitoli, o di un video o un audio del telefono, ascoltato sul telefono stesso
- **Utility:** testo da foto e PDF, immagini, codici QR
- **Colori:** parte dal rosso di Multi-Tool, poi ognuno sceglie il suo, rosa compreso

**Android:** `multi-tool.apk` è la stessa web app in una sua finestra. Si ricostruisce con `android/costruisci.sh`.

I file si lavorano sul telefono e non passano da nessun server. Solo le trascrizioni parlano con YouTube, da una pagina isolata (`src/youtube.html`) che non vede altro che il link. Dopo la prima apertura funziona anche senza internet.

## Com'è fatta

JavaScript senza framework: gli strumenti sono in `src/strumenti.js`, le operazioni sui PDF in `src/pdf.js`, i colori in `src/tema.js`.
Serve Node 22: `npm ci`, poi `npm run vedi` per aprirla sul computer e `npm run prova` per le prove.

A ogni modifica GitHub la prova con i motori di Safari e Chrome. Quando arriva su `main` la pubblica da solo su GitHub Pages.
I componenti usati e le loro licenze sono in [LICENZE.txt](LICENZE.txt).
