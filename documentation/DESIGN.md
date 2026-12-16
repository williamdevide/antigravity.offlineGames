# DESIGN.md — Offline Arcade Games v3.0 (Milkfed Devs)

## 1. Conceito Visual e Metáfora
- **Conceito:** *Tactile Pocket Arcade* — Hub de jogos mobile com superfícies limpas e táteis (inspirado em painéis de jogos casuais de bolso), alto contraste WCAG AAA e identidade institucional **Milkfed Devs && Reqs Lords**.
- **Tema Claro ("Bege Conforto"):**
  - Fundo principal: `#F5EFEB`
  - Cards / Superfícies elevadas: `#FAF6F1` / `#FFFFFF`
  - Superfície secundária: `#EDE4DC`
  - Bordas suaves: `#D4C5B6`
  - Texto principal (forte): `#2C2420`
  - Texto secundário: `#5F524C`
  - Acentos principais: Laranja Milkfed `#FF6B00`, Laranja Queimado `#C2410C`, Violeta Tátil `#7C3AED`, Turquesa `#0D9488`, Âmbar `#D97706`
- **Tema Escuro ("Dark Milkfed"):**
  - Fundo principal: `#0F1117`
  - Cards / Superfícies elevadas: `#161922` / `#1E222D`
  - Bordas: `#2E3445`
  - Texto principal (claro): `#F0F4F8`
  - Texto secundário: `#94A3B8`
  - Acentos: Laranja Milkfed `#FF6B00`, Âmbar `#FFE600`, Violeta `#A78BFA`, Turquesa `#2DD4BF`

## 2. Tipografia e Legibilidade Mobile
- **Fonte UI:** `'Plus Jakarta Sans', 'Inter', system-ui, sans-serif`
- **Fonte Mono / Versões / Contadores:** `'JetBrains Mono', 'Fira Code', monospace`
- **Escala Mínima Obrigatória (Mobile-First):**
  - Badges / Subtítulos curtos: `12px` (`text-xs`, peso 700–800)
  - Labels, descrições de botões e navegação: `14px` (`text-sm`, peso 600–800)
  - Botões principais (CTAs) e títulos de cards: `16px–18px` (`text-base` / `text-lg`, peso 800–900)
  - Títulos de tela cheia: `20px–28px` (`text-xl` / `text-2xl`, peso 900)
  - Alvo mínimo de toque: `44px × 44px` (`min-h-[44px]`)

## 3. Fluxo das 4 Telas Redesenhadas
1. **Splash Screen:** Limpa no tema ativo, logo Milkfed/Arcade centralizada, barra arco-íris arcade sob o título, subtítulo institucional e barra de carregamento na base com porcentagem animada (`0%–100%`).
2. **Configurações (Tela Cheia):** Cabeçalho `< CONFIGURAÇÕES`, sliders grossos de Volume/Música, toggles pílula com ícones `✓` / `×`, widget animado `60 FPS` (respeitando `prefers-reduced-motion`) e atalhos grandes para Sobre e Termos.
3. **Hub de Jogos (Scroll 2 Colunas):** Top bar fixa (Menu/Config, Saldo de Estrelas + Vitórias, Loja ⭐), card panorâmico **Minha Casa**, pílulas de filtro (`Todos`, `Tabuleiro`, `Puzzle`, `Ação & Cartas`) e grade 2 colunas de capas `.webp` preservadas com badges legíveis.
4. **Seleção de Dificuldade (Tela Cheia):** Hero com capa + resumo + botão `?` (Regras Rápidas), card central com **Mascote SVG reativo ao nível**, título de dificuldade em destaque, slider de 4 níveis e botões grandes `JOGUE VS. ROBÔ` / `JOGUE VS. AMIGO` (ou `JOGAR AGORA` para solo), além de seletores contextuais (como bandeira 🇧🇷/🇺🇸 em Damas).
