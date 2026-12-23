# Project Apocalypse — Environment & Project Setup Guide

This guide walks through installing the missing tools on your **MacBook Air M4**, creating the Unreal Engine 5 C++ project cleanly, and understanding how **Android** and **Windows PC** builds fit into the workflow.

---

## 1. Current System Audit (Verified)

| Component | Current Status | Action Required |
| :--- | :--- | :--- |
| **Workspace** | `/Users/ramasatyanarayanareddytetali/Game Development` (Empty) | Ready for project creation |
| **Hardware** | Apple Silicon (`arm64`), 10 CPU cores, 16 GB RAM, 235 GB free SSD | Sufficient for UE5 + 1 engine version (avoid installing multiple UE versions) |
| **macOS** | macOS 27.2.1 | Up to date |
| **C++ Compiler** | Command Line Tools (`Apple clang 21.0.0`) only — **Full Xcode missing** | **Must install full Xcode** |
| **Unreal Engine 5** | **Not installed** (Epic Games Launcher is installed) | **Must install UE 5.4 or 5.5** |
| **Android Tooling** | **Not installed** (No JDK, Android Studio, SDK, or NDK) | Needed later (Phase 16) for Android builds |
| **Blender** | **Not installed** | Optional now; needed when authoring custom 3D assets |
| **Windows Build Tools** | Cannot compile `Win64` natively on macOS | Requires a Windows PC / Windows VM / CI with Visual Studio 2022 |

---

## 2. Recommended Unreal Engine Version

Install **Unreal Engine 5.4** (or **5.5** if you prefer the newest release) via **Epic Games Launcher**:
- **Why 5.4 / 5.5?** Native Apple Silicon (`arm64`) editor binaries, mature Enhanced Input, Chaos Vehicles, World Partition, and solid Android Vulkan/Mobile support.
- **Storage Tip:** A full UE5 installation uses ~45–65 GB. With **235 GB free**, install **only one** UE5 version, and in **Installation Options**, you can uncheck **Templates and Feature Packs** only if tight on space (though keeping **Starter Content** and **Android** target platform support is recommended).

---

## 3. Step-by-Step Software Installation (macOS)

### Step A: Install Full Xcode (Required for C++ Compilation)
Unreal Engine 5 on macOS **cannot** compile C++ projects with Command Line Tools alone; it requires the full `Xcode.app` bundle.
1. Open the **Mac App Store** and install **Xcode**.
2. Once installed, open **Xcode** once to accept the license agreement and finish installing macOS components.
3. Open Terminal and switch the active developer directory to Xcode:
   ```zsh
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   sudo xcodebuild -license accept
   xcodebuild -version
   ```
   Confirm `xcodebuild -version` prints an Xcode version without errors.

### Step B: Install Unreal Engine 5
1. Open **Epic Games Launcher** (`/Applications/Epic Games Launcher.app`).
2. Sign in → go to the **Unreal Engine** tab → **Library** → click **`+` (Engine Versions)**.
3. Select **5.4.x** (or **5.5.x**) → click **Install**.
4. Click **Options** before installing:
   - Keep **Core Components** & **Starter Content**.
   - Check **Android** (under Target Platforms) if you plan to test Android builds from this Mac.
   - Leave **iOS / tvOS / Linux** unchecked if not needed to save disk space.
5. Default install path will be `/Users/Shared/Epic Games/UE_5.x`.

### Step C: Optional Tools (For Later Phases)
- **Android Development (Phase 16):** Install **Android Studio** + **Java JDK 17**, then configure Android SDK/NDK matching your installed UE5 version's `SetupAndroid.command` script inside `/Users/Shared/Epic Games/UE_5.x/Engine/Extras/Android/`.
- **3D Asset Creation:** Install **Blender** (free, native Apple Silicon build at `blender.org`) for creating original character/weapon/prop `.fbx` models.
- **Windows PC Builds (Phase 15):** When ready to ship a Windows executable (`Win64`) or Windows Dedicated Server, clone the project's Git repository onto a Windows 10/11 PC with **Visual Studio 2022** ("Desktop development with C++" + "Game development with C++" + Windows 10/11 SDK) and the matching UE 5.x version installed.

---

## 4. How to Create the Unreal Project From Scratch

**Do NOT create `.uproject` or binary files manually.** Use Unreal Editor so all platform configs and Xcode project files are generated properly:

1. Launch **Unreal Engine 5.x** from Epic Games Launcher.
2. In the **Unreal Project Browser**:
   - Select **Games** on the left.
   - Choose the **Third Person** template (or **Blank** — **Third Person** is recommended because it provides a working test mannequin and basic locomotion animations to verify your first milestone cleanly before replacing assets with original models).
3. Under **Project Defaults**:
   - **Project Type:** Select **C++** (not Blueprint-only!).
   - **Target Platform:** **Desktop** (we will configure Mobile/Android scalability profiles cleanly afterward).
   - **Quality Preset:** **Scalable** (recommended for MacBook Air M4 16 GB RAM and cross-platform Android targets).
   - **Starter Content:** Checked (useful for early test materials/audio).
   - **Raytracing:** Unchecked.
4. Set **Project Location** to:
   `/Users/ramasatyanarayanareddytetali/Game Development`
5. Set **Project Name** to:
   `ProjectApocalypse`
   *(This creates `/Users/ramasatyanarayanareddytetali/Game Development/ProjectApocalypse/ProjectApocalypse.uproject` without touching your `Docs/` folder.)*
6. Click **Create**. Unreal Editor will generate the C++ project, compile the initial module with Xcode, and open the Editor.

---

## 5. Next Step After Setup

Once `ProjectApocalypse.uproject` is created and opens in Unreal Editor:
1. Tell me the exact UE5 version you installed and confirm the project opened cleanly.
2. I will inspect the generated `ProjectApocalypse.uproject` and `Source/` files, verify a command-line C++ build with `UnrealBuildTool`, and begin **Phase 1 & Phase 2** (modular C++ architecture + playable third-person milestone).
