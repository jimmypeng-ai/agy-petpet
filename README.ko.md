[English](README.md) · [中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어** · [Deutsch](README.de.md) · [Español](README.es.md)

<p align="center">
  <a href="https://jimmypeng-ai.github.io/agy-petpet/"><img src="./docs/assets/readme/hero.png" width="100%" alt="PetPet — 크림색 아기 고양이, 살구색 시바견, 민트색 슬라임으로 표현한 친근한 Antigravity 반려동물 플러그인"></a>
</p>

# PetPet

**Antigravity에서 작업할 때 곁을 지켜 주는 반려동물.** AGY 플러그인을 설치하고 대화에서 반려동물을 고르면, 작은 친구가 작업 공간 옆에 함께합니다.

[![Release](https://img.shields.io/github/v/release/jimmypeng-ai/agy-petpet?style=flat&color=d16d32)](https://github.com/jimmypeng-ai/agy-petpet/releases/latest) [![CI](https://img.shields.io/github/actions/workflow/status/jimmypeng-ai/agy-petpet/ci.yml?branch=main&style=flat&label=CI)](https://github.com/jimmypeng-ai/agy-petpet/actions/workflows/ci.yml) [![MIT](https://img.shields.io/badge/code-MIT-6c8d70?style=flat)](LICENSE)

[반려동물 60종 둘러보기](https://jimmypeng-ai.github.io/agy-petpet/) · [AGY에 설치하기](#quick-start) · [설치되는 구성 요소](#what-gets-installed) · [기여하기](CONTRIBUTING.md)

<p align="center">
  <img src="./docs/assets/readme/studio-en.png" width="100%" alt="실제 PetPet Studio 화면: 반려동물 60종 갤러리, 관절이 움직이는 시바견 미리보기, 작업 상태 컨트롤과 Apply 버튼">
</p>

*실제 Studio 화면입니다. 같은 제작 도구를 AGY의 MCP 인터페이스에서도 사용할 수 있으며, 스크린샷은 별도로 연 제작 도구 화면입니다.*

<a id="what-gets-installed"></a>

## 무엇이 설치되나요?

PetPet은 **AGY 대화와 PetPet Studio 플러그인**에서 사용하며, 작업 공간 옆에 반려동물이 떠 있습니다.

- **AGY 안에서:** Studio를 열어 반려동물을 둘러보고, MCP 도구로 반려동물을 바꾸도록 요청할 수 있습니다.
- **작업 공간 옆에서:** 떠 있는 반려동물이 작업 활동에 반응합니다. 작은 캡슐 UI에는 대화 컨트롤과 알림이 표시됩니다.
- **백그라운드에서:** 설치 프로그램이 플러그인, MCP 서버, `hatch-pet` 스킬을 등록하고 네이티브 렌더링 도우미를 실행합니다.

Studio는 AGY 안에 내장되는 MCP 인터페이스입니다. 네이티브 도우미는 작업 공간 위에 떠 있는 반려동물을 그립니다. macOS에서는 `PetPetOverlay.app`, Windows에서는 `PetPetOverlay.exe`라는 이름으로 실행됩니다.

평소에는 AGY에서 플러그인을 사용하면 되며, 도우미를 매번 별도 앱처럼 실행할 필요는 없습니다. 도우미를 종료하면 떠 있는 반려동물도 사라집니다. 반려동물이 보이지 않으면 AGY에 PetPet의 백그라운드 도우미를 실행해 달라고 요청하세요.

<a id="quick-start"></a>

## AGY에서 시작하기

**요구 사항:** Antigravity, Node.js 18 이상, macOS 13 이상(Apple Silicon 또는 Intel) 또는 Windows 10/11 x64. 미리 빌드된 패키지를 사용하면 로컬 컴파일러가 필요하지 않습니다.

다음 내용을 AGY 대화에 복사해 보내세요.

```text
https://github.com/jimmypeng-ai/agy-petpet 저장소에서 PetPet을 설치해 줘.
내 운영체제에 맞는 최신 릴리스를 사용하고 AGY 플러그인,
MCP 도구와 hatch-pet 스킬을 등록한 다음, 떠 있는 반려동물의 도우미를 실행해 줘.
반려동물이 실행 중인지 확인하고 AGY 안에서 PetPet Studio를 열어 줘.
```

설치가 끝나면 다음 요청을 해 보세요.

```text
PetPet Studio를 열고 사용할 수 있는 반려동물을 보여 줘.
```

```text
내 PetPet 반려동물을 voxel-shiba-3d로 바꿔 줘.
```

설치 프로그램이 도우미를 실행합니다. AGY에 새 도구가 표시되지 않으면 AGY를 다시 로드하고 새 대화를 여세요.

<details>
<summary>터미널 명령이나 ZIP 파일로 설치하고 싶으신가요?</summary>

**macOS**

```bash
bash <(curl -fsSL https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.sh)
```

**Windows — PowerShell**

```powershell
irm https://raw.githubusercontent.com/jimmypeng-ai/agy-petpet/main/scripts/quick-install.ps1 | iex
```

**수동 설치:** 운영체제에 맞는 [릴리스 ZIP](https://github.com/jimmypeng-ai/agy-petpet/releases/latest)을 내려받아 압축을 푼 뒤, macOS에서는 `install.command`, Windows에서는 `install.cmd`를 실행하세요. 이 방법으로도 같은 플러그인과 도우미가 설치됩니다.

설치 경로와 제거 방법은 [추가 안내](docs/DEVELOPMENT.md#installation-details-and-removal)를 확인하세요.

</details>

<a id="core-capabilities"></a>
<a id="60-built-in-pets"></a>

## 함께할 반려동물 고르기

**기본 제공 반려동물 60종:** 관절이 움직이는 True-3D 캐릭터 6종과 `CC0-1.0` 라이선스의 2.5D 스킨 54종이 있습니다. [온라인 카탈로그](https://jimmypeng-ai.github.io/agy-petpet/)에서 시바견, 카피바라, 고양이, 슬라임, 드래곤 등을 만나 보세요.

캐릭터를 선택하면 미리 볼 수 있고, **Apply**를 누르면 떠 있는 반려동물이 바뀝니다. **Use in AGY** 프롬프트를 복사해 대화에 보내도 됩니다. 투명한 여백을 클릭하면 뒤에 있는 창으로 클릭이 전달되며, 반려동물과 컨트롤은 계속 조작할 수 있습니다.

<a id="petpet-studio--hatch-pet"></a>

## 나만의 반려동물 만들기

Studio에서 이미지 한 장 또는 최대 다섯 가지 표정 이미지를 사용하고, 작업 상태별 모습을 미리 본 뒤 공유 가능한 스킨 ZIP으로 내보낼 수 있습니다. `hatch-pet`은 짧은 설명이나 참조 이미지로 반려동물을 만드는 AGY 워크플로를 제공합니다. 이미지 제작에는 사용 중인 AGY 환경에서 이용할 수 있는 이미지 도구를 사용합니다.

| AGY 도구 | 용도 |
| --- | --- |
| `open_studio` | AGY 안에서 반려동물 제작 도구 열기 |
| `list_skins` | 기본 제공 60종과 로컬에서 내보낸 스킨 목록 보기 |
| `select_skin` | 실행 중인 반려동물을 바꾸고 브리지가 변경을 확인했는지 보고하기 |

## 지원 언어

이 README는 **영어, 중국어, 일본어, 한국어, 독일어, 스페인어**로 제공됩니다. 애플리케이션과 웹사이트는 현재 **영어, 중국어 간체, 일본어**를 지원합니다. README가 번역되어 있다고 해서 애플리케이션의 모든 화면에서 여섯 언어를 지원한다는 뜻은 아닙니다.

<a id="architecture-security--compatibility"></a>

## 개발과 기여, 더 알아보기

[개발 가이드](docs/DEVELOPMENT.md) · [기여 안내](CONTRIBUTING.md) · [변경 기록](CHANGELOG.md) · [보안](SECURITY.md)

AGY 플러그인은 `plugin/`, Studio는 `packages/studio/`, 네이티브 도우미는 `packages/macos-overlay/`와 `packages/windows-overlay/`에 있습니다. 로컬 브리지는 루프백 주소 `127.0.0.1:19823`에서 연결을 받습니다.

코드에는 [MIT 라이선스](LICENSE)가 적용됩니다. 기본 제공 스킨 팩 54종의 [레지스트리](skins/registry.json)에는 `CC0-1.0` 라이선스가 명시되어 있습니다. 직접 만든 스킨과 번역 기여를 환영합니다.
