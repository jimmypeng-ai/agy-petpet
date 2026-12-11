[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Deutsch](README.de.md) · **Español**

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet — un simpático plugin de compañía para Antigravity, ilustrado con un gatito color crema, un shiba color albaricoque y un slime verde menta"></a>
</p>

# PetPet

**Una mascota que te acompaña mientras trabajas con Antigravity.** Instala el plugin de AGY, elige una mascota en el chat y disfruta de un poco de compañía junto a tu espacio de trabajo.

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[Explora las 60 mascotas](https://jimmypeng-ai.github.io/agy-petpet/) · [Instalar en AGY](#quick-start) · [Qué se instala](#what-gets-installed) · [Contribuir](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="Interfaz real de PetPet Studio: galería de 60 mascotas, vista previa de un shiba articulado, controles de estado de las tareas y botón Apply">
</p>

*Interfaz real de Studio. El mismo taller está disponible a través de la interfaz MCP de AGY; la captura muestra el taller abierto por separado.*

<a id="what-gets-installed"></a>

## ¿Qué se instala?

PetPet se usa desde **las conversaciones de AGY y el plugin PetPet Studio**, con una mascota flotante junto a tu espacio de trabajo:

- **Dentro de AGY:** abre Studio, explora las mascotas y pide a las herramientas MCP que cambien tu mascota.
- **Junto a tu trabajo:** la mascota flotante reacciona a la actividad de las tareas. Su cápsula compacta ofrece controles de conversación y notificaciones.
- **En segundo plano:** el instalador registra el plugin, el servidor MCP y la skill `hatch-pet`, y después inicia un proceso auxiliar nativo de renderizado.

Studio es la interfaz MCP integrada. El proceso auxiliar nativo dibuja la mascota flotante sobre tu espacio de trabajo. En macOS se llama `PetPetOverlay.app`; en Windows, `PetPetOverlay.exe`.

Puedes usar el plugin desde AGY sin tener que abrir el proceso auxiliar como una aplicación aparte cada día. Si lo cierras, la mascota flotante también se cierra. Si no ves la mascota, pide a AGY que inicie el proceso auxiliar de PetPet en segundo plano.

<a id="quick-start"></a>

## Empieza en AGY

**Requisitos:** Antigravity, Node.js 18 o posterior y macOS 13 o posterior (Apple Silicon o Intel), o Windows 10/11 x64. Los paquetes precompilados no necesitan un compilador local.

Copia esta petición en una conversación de AGY:

```text
Instala PetPet desde https://github.com/jimmypeng-ai/agy-petpet.
Usa la última versión para mi sistema operativo, registra el plugin de AGY,
las herramientas MCP y la skill hatch-pet, e inicia el proceso auxiliar de la mascota flotante.
Comprueba que la mascota esté en ejecución y abre PetPet Studio dentro de AGY.
```

Cuando termine la instalación, prueba lo siguiente:

```text
Abre PetPet Studio y muéstrame las mascotas disponibles.
```

```text
Cambia mi mascota de PetPet a voxel-shiba-3d.
```

El instalador inicia el proceso auxiliar. Si AGY aún no detecta las nuevas herramientas, recarga AGY y abre una conversación nueva.

<details>
<summary>¿Prefieres un comando de terminal o descargar un ZIP?</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**Instalación manual:** descarga el [ZIP de la versión](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) correspondiente a tu sistema, descomprímelo y ejecuta `install.command` en macOS o `install.cmd` en Windows. Estas opciones instalan el mismo plugin y proceso auxiliar.

Consulta las rutas y cómo desinstalar en las [notas de instalación](docs/DEVELOPMENT.md#installation-details-and-removal).

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## Encuentra tu mascota

**60 mascotas incluidas:** 6 personajes True-3D articulados y 54 skins 2.5D con licencia `CC0-1.0`. Descubre shibas, capibaras, gatos, slimes, dragones y más en el [catálogo en línea](https://jimmypeng-ai.github.io/agy-petpet/).

Selecciona un personaje para verlo en la vista previa; **Apply** cambia la mascota flotante. También puedes copiar la petición de **Use in AGY** y enviarla en tu conversación. Los clics en los márgenes transparentes pasan a la ventana que hay debajo, mientras que la mascota y sus controles siguen siendo interactivos.

<a id="petpet-studio--hatch-pet"></a>

## Crea una mascota a tu gusto

Usa una imagen o hasta cinco expresiones en Studio, previsualiza los estados de las tareas y exporta una skin en formato ZIP para compartirla. `hatch-pet` ofrece a AGY un flujo de trabajo para crear una mascota a partir de una breve descripción o una imagen de referencia, usando las herramientas de imagen disponibles en tu entorno de AGY.

| Herramienta de AGY | Para qué sirve |
| --- | --- |
| `open_studio` | Abrir el taller de mascotas dentro de AGY |
| `list_skins` | Mostrar las 60 mascotas incluidas y las exportaciones locales |
| `select_skin` | Cambiar la mascota en ejecución e indicar si el puente ha confirmado el cambio |

## Idiomas

Este README está disponible en **inglés, chino, japonés, coreano, alemán y español**. La aplicación y el sitio web admiten actualmente **inglés, chino simplificado y japonés**. Las traducciones del README no implican que todas las pantallas de la aplicación estén disponibles en esos seis idiomas.

<a id="architecture-security--compatibility"></a>

## Desarrolla, contribuye y descubre más

[Guía de desarrollo](docs/DEVELOPMENT.md) · [Contribuir](CONTRIBUTING.md) · [Historial de cambios](CHANGELOG.md) · [Seguridad](SECURITY.md)

El plugin de AGY está en `plugin/`, Studio en `packages/studio/` y los procesos auxiliares nativos en `packages/macos-overlay/` y `packages/windows-overlay/`. El puente local escucha en la dirección de bucle local `127.0.0.1:19823`.

El código tiene [licencia MIT](LICENSE). Los 54 paquetes de skins incluidos declaran la licencia `CC0-1.0` en su [registro](skins/registry.json). Las skins originales y las traducciones son bienvenidas.
