[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Deutsch** · [Español](README.es.md)

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet — ein freundliches Begleiter-Plugin für Antigravity, illustriert mit einem cremefarbenen Kätzchen, einem apricotfarbenen Shiba und einem mintgrünen Slime"></a>
</p>

# PetPet

**Ein tierischer Begleiter für deine Arbeit mit Antigravity.** Installiere das AGY-Plugin, wähle im Chat ein Tier aus und lass dir bei der Arbeit Gesellschaft leisten.

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[60 Begleiter entdecken](https://jimmypeng-ai.github.io/agy-petpet/) · [In AGY installieren](#quick-start) · [Was wird installiert?](#what-gets-installed) · [Mitwirken](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="Die echte Oberfläche von PetPet Studio: Galerie mit 60 Begleitern, Vorschau eines Shibas mit beweglichen Gelenken, Steuerelemente für Aufgabenstatus und die Schaltfläche Apply">
</p>

*Die tatsächliche Studio-Oberfläche. Dieselbe Werkstatt ist über die MCP-Oberfläche von AGY verfügbar; der Screenshot zeigt die separat geöffnete Werkstatt.*

<a id="what-gets-installed"></a>

## Was wird installiert?

Du nutzt PetPet über **AGY-Gespräche und das PetPet-Studio-Plugin**. Dein Begleiter schwebt dabei neben deinem Arbeitsbereich:

- **In AGY:** Öffne Studio, stöbere durch die Begleiter und bitte die MCP-Tools, dein Tier zu wechseln.
- **Neben deiner Arbeit:** Dein schwebender Begleiter reagiert auf Aufgabenaktivität. Seine kompakte Kapsel bietet Gesprächssteuerung und Benachrichtigungen.
- **Im Hintergrund:** Das Installationsprogramm registriert das Plugin, den MCP-Server und den Skill `hatch-pet` und startet einen nativen Rendering-Hilfsprozess.

Studio ist die eingebettete MCP-Oberfläche. Der native Hilfsprozess zeichnet den schwebenden Begleiter über deinem Arbeitsbereich. Unter macOS heißt er `PetPetOverlay.app`, unter Windows `PetPetOverlay.exe`.

Du kannst das Plugin von AGY aus nutzen, ohne den Hilfsprozess im Alltag als separate App starten zu müssen. Wenn du ihn beendest, verschwindet auch der schwebende Begleiter. Wenn dein Begleiter nicht sichtbar ist, bitte AGY, den Hintergrund-Hilfsprozess von PetPet zu starten.

<a id="quick-start"></a>

## In AGY loslegen

**Voraussetzungen:** Antigravity, Node.js 18 oder neuer und entweder macOS 13 oder neuer (Apple Silicon oder Intel) oder Windows 10/11 x64. Für die vorgefertigten Pakete brauchst du keinen lokalen Compiler.

Kopiere diese Anfrage in ein AGY-Gespräch:

```text
Installiere PetPet von https://github.com/jimmypeng-ai/agy-petpet.
Verwende die neueste Version für mein Betriebssystem, registriere das AGY-Plugin,
die MCP-Tools und den Skill hatch-pet und starte den Hilfsprozess für den schwebenden Begleiter.
Prüfe, ob der Begleiter läuft, und öffne dann PetPet Studio in AGY.
```

Nach der Einrichtung kannst du Folgendes ausprobieren:

```text
Öffne PetPet Studio und zeige mir die verfügbaren Begleiter.
```

```text
Wechsle meinen PetPet-Begleiter zu voxel-shiba-3d.
```

Das Installationsprogramm startet den Hilfsprozess. Falls AGY die neuen Tools noch nicht erkannt hat, lade AGY neu und öffne ein neues Gespräch.

<details>
<summary>Lieber per Terminal-Befehl oder ZIP-Download installieren?</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**Manuelle Installation:** Lade die passende [Release-ZIP-Datei](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) herunter, entpacke sie und führe unter macOS `install.command` oder unter Windows `install.cmd` aus. Diese Wege richten dasselbe Plugin und denselben Hilfsprozess ein.

Installationspfade und Hinweise zur Entfernung stehen in den [ergänzenden Installationshinweisen](docs/DEVELOPMENT.md#installation-details-and-removal).

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## Finde deinen Begleiter

**60 integrierte Begleiter:** 6 True-3D-Figuren mit beweglichen Gelenken und 54 2.5D-Skins unter `CC0-1.0`. Entdecke Shibas, Capybaras, Katzen, Slimes, Drachen und mehr im [Online-Katalog](https://jimmypeng-ai.github.io/agy-petpet/).

Wähle eine Figur für die Vorschau aus; mit **Apply** wechselst du den schwebenden Begleiter. Du kannst auch die Anfrage unter **Use in AGY** kopieren und im Gespräch senden. Klicks auf transparente Randbereiche werden an das darunterliegende Fenster weitergegeben. Das Tier und seine Steuerelemente bleiben bedienbar.

<a id="petpet-studio--hatch-pet"></a>

## Gestalte deinen eigenen Begleiter

Verwende in Studio ein Bild oder bis zu fünf Gesichtsausdrücke, sieh dir die Aufgabenstatus in der Vorschau an und exportiere deinen Skin als ZIP-Datei zum Teilen. `hatch-pet` gibt AGY einen Workflow, um aus einer kurzen Beschreibung oder einem Referenzbild einen Begleiter zu erstellen. Dafür verwendet es die Bildwerkzeuge, die in deiner AGY-Umgebung verfügbar sind.

| AGY-Tool | Wofür du es nutzt |
| --- | --- |
| `open_studio` | Die Begleiter-Werkstatt in AGY öffnen |
| `list_skins` | Alle 60 integrierten Begleiter und lokale Exporte auflisten |
| `select_skin` | Den laufenden Begleiter wechseln und melden, ob die Bridge den Wechsel bestätigt hat |

## Sprachen

Diese README gibt es auf **Englisch, Chinesisch, Japanisch, Koreanisch, Deutsch und Spanisch**. Anwendung und Website unterstützen derzeit **Englisch, vereinfachtes Chinesisch und Japanisch**. Die README-Übersetzungen bedeuten nicht, dass jede Ansicht der Anwendung diese sechs Sprachen unterstützt.

<a id="architecture-security--compatibility"></a>

## Entwickeln, mitwirken und mehr erfahren

[Entwicklungsleitfaden](docs/DEVELOPMENT.md) · [Mitwirken](CONTRIBUTING.md) · [Änderungsprotokoll](CHANGELOG.md) · [Sicherheit](SECURITY.md)

Das AGY-Plugin liegt in `plugin/`, Studio in `packages/studio/` und die nativen Hilfsprozesse in `packages/macos-overlay/` und `packages/windows-overlay/`. Die lokale Bridge lauscht auf der Loopback-Adresse `127.0.0.1:19823`.

Der Code steht unter der [MIT-Lizenz](LICENSE). Die 54 mitgelieferten Skin-Pakete sind in ihrer [Registry](skins/registry.json) mit `CC0-1.0` ausgewiesen. Eigene Skins und Übersetzungen sind willkommen.
