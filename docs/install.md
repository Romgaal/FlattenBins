# Installation — Magic Folder

## Méthode 1 — Manuelle (recommandée, sans outil tiers)

### Mac

1. Télécharge et décompresse le repo (ou clone-le)
2. Active le mode debug Adobe CEP dans le terminal :
   ```bash
   defaults write com.adobe.CSXS.11 PlayerDebugMode 1
   ```
   > Remplace `11` par la version de CEP correspondant à ta version de Premiere Pro :
   > PP 2023 → CSXS.11 / PP 2024 → CSXS.11 / PP 2025 → CSXS.12

3. Copie le dossier `extension/` dans :
   ```
   ~/Library/Application Support/Adobe/CEP/extensions/com.roro.flattenbins/
   ```
4. Redémarre Premiere Pro
5. `Fenêtre > Extensions > Magic Folder`

### Windows

1. Active le mode debug :
   - Ouvre `regedit`
   - Va dans `HKEY_CURRENT_USER\SOFTWARE\Adobe\CSXS.11`
   - Crée une valeur String `PlayerDebugMode` = `1`

2. Copie le dossier `extension/` dans :
   ```
   C:\Users\[TON_NOM]\AppData\Roaming\Adobe\CEP\extensions\com.roro.flattenbins\
   ```

3. Redémarre Premiere Pro → `Fenêtre > Extensions > Magic Folder`

---

## Méthode 2 — ZXP (version signée, sans mode debug)

> Disponible dans les Releases GitHub

1. Télécharge `FlattenBins-X.X.X.zxp` depuis [les Releases](https://github.com/Romgaal/FlattenBins/releases)
2. Installe [ZXP Installer](https://aescripts.com/learn/zxp-installer/) (gratuit)
3. Glisse le `.zxp` dans ZXP Installer
4. Redémarre Premiere Pro

---

## Mise à jour

### Méthode manuelle
Remplace les fichiers dans le dossier CEP par les nouveaux, redémarre PP.

### Via le panel (notification auto)
Le panel affiche une notification ⬆️ quand une mise à jour est disponible.
Clique sur le lien pour accéder à la dernière release.

---

## Désinstallation

Supprime le dossier :
```
~/Library/Application Support/Adobe/CEP/extensions/com.roro.flattenbins/
```
