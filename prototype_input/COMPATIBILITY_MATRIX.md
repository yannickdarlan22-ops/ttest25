# COMPATIBILITY_MATRIX — Release 1

## Runtime support (cible validée)

| Composant | Version recommandée | Statut |
|---|---|---|
| Node.js | 22.x | ✅ validé |
| npm | 10+ | ✅ validé |
| Rust toolchain | stable | ✅ requis pour build Tauri |
| Tauri CLI | 2.x | ✅ validé |
| Ollama | récent (local) | ✅ requis worker |
| OS cible runtime | Windows x64 | ✅ validé |

## Notes
- `build-worker.bat` gère l'ajout `%USERPROFILE%\\.cargo\\bin` au PATH.
- Sans `cargo/rustc`, build Tauri impossible.
- Ollama doit être accessible localement pour la chaîne inférence.

---

## Matrice composants

| Composant | Exécution dev | Exécution release |
|---|---|---|
| lb-server | node server.js | (option exe possible) |
| worker-agent | node agent.js | worker-agent.exe |
| LB UI | vite dev | Tauri app |
| worker-ui | vite dev | MSI / NSIS EXE |

---

## Incompatibilités connues
- Environnements sans droits process/ports: démarrage agent/Ollama limité
- Codepage console Windows non UTF-8: caractères accentués possiblement dégradés en logs

