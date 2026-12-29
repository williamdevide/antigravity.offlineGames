---
version: "2.1"
name: Pocket Arcade Tátil (Milkfed Devs)
description: Linguagem visual mobile-first, 100% offline e tátil da suíte Offline Arcade.
colors:
  # Tema 1 (Padrão): Bege Conforto
  bege-bg: "#F5EFEB"
  bege-card: "#FAF6F1"
  bege-elevated: "#FFFFFF"
  bege-muted: "#EDE4DC"
  bege-border: "#D4C5B6"
  bege-text-primary: "#2C2420"
  bege-text-secondary: "#5F524C"
  bege-accent-primary: "#FF6B00"
  bege-accent-strong: "#C2410C"
  bege-accent-violet: "#7C3AED"
  # Tema 2: Claro Puro
  light-bg: "#F4F6F9"
  light-card: "#FFFFFF"
  light-elevated: "#FFFFFF"
  light-muted: "#E8EDF4"
  light-border: "#CBD5E1"
  light-text-primary: "#111827"
  light-text-secondary: "#475569"
  light-accent-primary: "#1D4ED8"
  light-accent-strong: "#1E40AF"
  light-accent-violet: "#6D28D9"
  # Tema 3: Dark Milkfed
  dark-bg: "#0F1117"
  dark-card: "#161922"
  dark-elevated: "#1E222D"
  dark-muted: "#2A2F3D"
  dark-border: "#2E3445"
  dark-text-primary: "#F0F4F8"
  dark-text-secondary: "#94A3B8"
  dark-accent-primary: "#FF6B00"
  dark-accent-strong: "#FFE600"
  dark-accent-violet: "#A78BFA"
  # Tema 4: Grafite Titânio
  graphite-bg: "#1E232B"
  graphite-card: "#262C36"
  graphite-elevated: "#303744"
  graphite-muted: "#38404F"
  graphite-border: "#434D5E"
  graphite-text-primary: "#F0F4F8"
  graphite-text-secondary: "#A6B3C5"
  graphite-accent-primary: "#FFE600"
  graphite-accent-strong: "#F59E0B"
  graphite-accent-violet: "#A78BFA"
typography:
  hero-title:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px–24px
    fontWeight: 900
    lineHeight: 1.2
    letterSpacing: -0.02em
  active-reading:
    fontFamily: Plus Jakarta Sans
    fontSize: 15px–16px
    fontWeight: 700
    lineHeight: 1.4
  ui-floor:
    fontFamily: Plus Jakarta Sans
    fontSize: 13px–14px
    fontWeight: 700
    lineHeight: 1.25
  compact-exception:
    fontFamily: Plus Jakarta Sans
    fontSize: 12px
    fontWeight: 800
    lineHeight: 1.2
    usage: Somente micro-labels da BottomNavBar (5 abas em 390px) e badge de dificuldade no GameHud.
  mono-metric:
    fontFamily: JetBrains Mono
    fontSize: 13px–14px
    fontWeight: 800
    lineHeight: 1.2
  banned:
    fontSize: "<=11px (100% banido em toda a UI)"
rounded:
  sm: 12px
  md: 16px
  lg: 20px
  xl: 24px
  sheet: 32px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  touch-min: 44px
  nav-height: 54px
components:
  arcade-btn-3d:
    backgroundColor: "{colors.bege-accent-primary}"
    rounded: "{rounded.md}"
    height: "{spacing.touch-min}"
  bottom-nav-bar:
    backgroundColor: "{colors.bege-card}"
    height: "{spacing.nav-height}"
  bottom-sheet:
    backgroundColor: "{colors.bege-card}"
    rounded: "{rounded.sheet}"
---

# Offline Arcade — Design System (Pocket Arcade Tátil)

## Overview

A linguagem **Pocket Arcade Tátil (Milkfed Devs)** transforma a suíte *Offline Arcade* em um aplicativo nativo de bolso — rápido, acolhedor, 100% offline e confortável em telas mobile de 360px até tablets/desktop.

Princípios fundamentais:
- **Sensação de App Nativo:** viewport travado em `100dvh`, navegação fixa por Bottom Navigation Bar, Bottom Sheets em modais secundários, sem rodapé institucional de site na tela inicial e boot instantâneo em visitas recorrentes.
- **Tatilidade Pocket Arcade:** botões principais com profundidade inferior física (`.arcade-btn-3d`), resposta visual de clique (`translateY(2px)`), áudio procedural e feedback háptico opcional.
- **Contraste Inegociável:** leitura imediata sob sol ou no escuro absoluto em todos os 4 temas oficiais.

## Colors

Todos os componentes de interface devem consumir exclusivamente os tokens semânticos definidos em `frontend/src/index.css` (`.milkfed-bg`, `.milkfed-card`, `.milkfed-elevated`, `.milkfed-muted`, `.milkfed-text-primary`, `.milkfed-text-secondary`), sem cores fixas `bg-white` ou `bg-slate-900` soltas nos containers.

### Regra de Contraste Milkfed
- **Temas Claros (`bege`, `light`):** letras, ícones e objetos de interface sempre **escuros/fortes** (`#2C2420` ou `#111827`) sobre fundos claros, garantindo contraste >= 7:1 no texto principal e >= 4.5:1 no texto secundário.
- **Temas Escuros (`dark`, `graphite`):** letras, ícones e objetos de interface sempre **claros/luminosos** (`#F0F4F8` e secundários `#94A3B8` / `#A6B3C5`) sobre superfícies escuras sem ofuscamento.

### Paleta dos 4 Temas Oficiais

| Token CSS | `bege` (Padrão — Bege Conforto) | `light` (Claro Puro) | `dark` (Dark Milkfed) | `graphite` (Grafite Titânio) |
| --- | --- | --- | --- | --- |
| `--surface-bg` | `#F5EFEB` | `#F4F6F9` | `#0F1117` | `#1E232B` |
| `--surface-card` | `#FAF6F1` | `#FFFFFF` | `#161922` | `#262C36` |
| `--surface-elevated` | `#FFFFFF` | `#FFFFFF` | `#1E222D` | `#303744` |
| `--surface-muted` | `#EDE4DC` | `#E8EDF4` | `#2A2F3D` | `#38404F` |
| `--border-subtle` | `#D4C5B6` | `#CBD5E1` | `#2E3445` | `#434D5E` |
| `--text-primary` | `#2C2420` | `#111827` | `#F0F4F8` | `#F0F4F8` |
| `--text-secondary` | `#5F524C` | `#475569` | `#94A3B8` | `#A6B3C5` |
| `--accent-primary` | `#FF6B00` | `#1D4ED8` | `#FF6B00` | `#FFE600` |
| `--accent-strong` | `#C2410C` | `#1E40AF` | `#FFE600` | `#F59E0B` |
| `--accent-violet` | `#7C3AED` | `#6D28D9` | `#A78BFA` | `#A78BFA` |
| `meta[name="theme-color"]` | `#F5EFEB` | `#F4F6F9` | `#0F1117` | `#1E232B` |

Sincronização no `<html>`:
- `data-theme="<bege|light|dark|graphite>"` define os tokens CSS.
- Classe `.dark` é aplicada quando `isDarkTheme(theme)` é `true` (`dark` e `graphite`), mantendo compatibilidade com variantes `dark:` do Tailwind v4.

## Typography

Régua **Pocket Arcade Legível (`v2.1`)** — legibilidade imediata em `390×844` com fontes **100% empacotadas offline** via Fontsource (zero requisições externas):
- **UI & Títulos — `Plus Jakarta Sans`** (`@fontsource/plus-jakarta-sans`, pesos `500`, `600`, `700`, `800`): geométrica, amigável e altamente legível em telas compactas.
- **Métricas & Placar — `JetBrains Mono`** (`@fontsource/jetbrains-mono`, pesos `600`, `700`): aplicada via `.font-mono` para placares, temporizadores, níveis, saldos de estrelas e versão (`vX.Y.Z`), garantindo alinhamento tabular sem tremor visual.

### Escala Mobile-First (`390×844`)
- **Banido:** `text-[6px]` até `text-[11px]` (`<=11px`) em qualquer elemento de UI.
- **Piso UI (`13px–14px` — `text-[13px]` / `text-sm`):** rótulos, badges, placares, status, preços, missões, avisos curtos e botões.
- **Exceção compacta única (`12px` — `text-xs`):** permitida exclusivamente nos micro-labels dos 5 botões da `BottomNavBar` (para caber em 1 linha em `390px`) e no badge de dificuldade do `GameHud`.
- **Leitura ativa (`15px–16px` — `text-[15px]` / `text-base`):** descrições, regras, avisos, pistas e títulos de card, sempre em `font-bold` / `font-extrabold` com alto contraste nos 4 temas Milkfed.
- **Hero (`16px–24px` — `text-base` a `text-2xl`):** títulos de jogo no `GameHud`, cabeçalhos de tela e títulos de destaque em modais.

## Layout

- **App Shell `100dvh`:** container raiz `flex h-[100dvh] flex-col overflow-hidden` com rolagem restrita apenas ao corpo interno de cada aba.
- **Safe Areas (Notch & Gesture Bar):**
  - `.pt-safe`: `padding-top: max(0.5rem, env(safe-area-inset-top));` obrigatório em todos os headers de topo (`HubScreen`, `ProfileScreen`, `HouseShopModal`, `GameHud`, `SettingsModal`, `SplashScreen`).
  - `.pb-safe`: `padding-bottom: max(0.75rem, env(safe-area-inset-bottom));` obrigatório na `BottomNavBar`, em Bottom Sheets e telas full-screen.
- **Alvos de Toque (`>= 44px`):**
  - Botões de ação e ícones clicáveis devem respeitar alvo mínimo de `44×44px` (ou `40×40px` apenas em barras compactas de HUD in-game com espaçamento seguro).
  - Itens da Bottom Navigation Bar: `min-h-[54px]`.
  - Linhas clicáveis de listas de configuração (`ProfileScreen`): `min-h-[52px]`.
- **Carrosséis Horizontais:** usar `.no-scrollbar` com `snap-x` em trilhos horizontais ("Continuar Jogando" e pílulas de categoria).

## Elevation & Depth

- **Botões Táteis 3D (`.arcade-btn-3d`):** profundidade física via `border-bottom-width: 4px` (com cor inferior mais escura coerente ao preenchimento, ex.: `border-b-[#C2410C]` no laranja) e compressão ativa `transform: translateY(2px)` em `110ms cubic-bezier(0.2, 0.8, 0.2, 1)`.
- **Sombras de Cartão (`.arcade-card-shadow`):** sombra quente e suave nos temas claros; sombra profunda com hairline `rgba(255, 255, 255, 0.06)` nos temas escuros.
- **Hierarquia Tonal:** `--surface-bg` (fundo) → `--surface-card` (cartões e barras) → `--surface-elevated` (controles ativos/chips) → `--surface-muted` (blocos internos de estatísticas).

## Shapes

- **Cartões de Jogo e Painéis:** `rounded-2xl` (`16px`) a `rounded-3xl` (`24px`).
- **Botões Táteis e Inputs:** `rounded-2xl` (`16px`) ou `rounded-full` para pílulas de categoria e busca.
- **Bottom Sheets (Mobile):** `rounded-t-[2rem]` (`32px`) encostados na base em mobile (`items-end`) e `sm:rounded-3xl` centralizados em desktop (`sm:items-center`).

## Components

1. **Bottom Navigation Bar (`BottomNavBar.tsx`):**
   - Fixa na base do App Shell durante a navegação no Hub; oculta dentro de partidas (`route.screen === 'game'`).
   - 4 abas fixas: **Jogos** (`games`), **Casa** (`house`), **Loja** (`shop`) e **Perfil** (`profile`), com pílula ativa animada (`layoutId="bottom-nav-pill"`).
2. **Bottom Sheets (`DeveloperModal.tsx`, `TermsModal.tsx`):**
   - Alça superior central (*drag handle* `h-1.5 w-12 rounded-full bg-[var(--border-subtle)]`), `.pb-safe` e fechamento por tecla `Esc`.
3. **Seletor Visual de Temas (`ProfileScreen.tsx` & `SettingsModal.tsx`):**
   - Grade 2×2 construída dinamicamente a partir de `THEME_OPTIONS`, exibindo miniatura fiel de `bg`, `card`, `accent` e `text` de cada tema.
4. **HUD In-Game (`GameHud.tsx`):**
   - Header translúcido com `.milkfed-card`, `backdrop-blur-md`, `.pt-safe` e controles `.milkfed-elevated`.
5. **Acessibilidade de Movimento:**
   - Respeita `@media (prefers-reduced-motion: reduce)` reduzindo animações e transições automaticamente.

## Do's and Don'ts

- **Do:** usar sempre classes `.milkfed-*` e variáveis CSS `--surface-*` / `--text-*` para suportar automaticamente os 4 temas.
- **Do:** manter fontes e assets 100% locais (zero CDNs de fonte, zero dependências de rede).
- **Do:** aplicar `.pt-safe` em headers e `.pb-safe` em barras/sheets inferiores.
- **Do:** manter botões primários táteis com `.arcade-btn-3d` e alvos de toque confortáveis (`>= 44px`).
- **Don't:** colocar `bg-white`, `bg-slate-50` ou `dark:bg-slate-900` hardcoded em containers de UI do Hub, HUD ou modais.
- **Don't:** exibir rodapé institucional de site na Home (`HubScreen`) — links institucionais vivem exclusivamente na aba `Perfil` e em `SettingsModal`.
- **Don't:** alterar a assinatura de `GameMetadata.filterGroup` (`'board' | 'puzzle' | 'action_cards'`) ao adicionar filtros virtuais como `'favorites'` ou `'multiplayer'`.
