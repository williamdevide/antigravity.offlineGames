"""
Camada 3 (/execution) — Auditoria Visual e Interativa Mobile via Playwright (v5).
Valida viewports 360x800 e 390x844 em http://localhost:4173:
- Batalha Naval: preview translúcido imediato na grade e no cursor do mouse,
  rotação ao vivo (H -> V) no botão Girar, fixação via botão Fixar e 4 fundos 9:16 sem overflow.
"""

from pathlib import Path
import re
import sys
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent
SCREENSHOT_DIR = ROOT_DIR / "documentation" / "qa-screenshots"
SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
BASE_URL = "http://localhost:4173"


def assert_no_overflow(page, label: str) -> None:
    metrics = page.evaluate(
        """() => ({
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth,
            scrollH: document.documentElement.scrollHeight,
            innerH: window.innerHeight
        })"""
    )
    if metrics["scrollW"] > metrics["innerW"] or metrics["scrollH"] > metrics["innerH"]:
        raise AssertionError(
            f"Overflow detectado em '{label}': "
            f"scroll=({metrics['scrollW']}x{metrics['scrollH']}) > viewport=({metrics['innerW']}x{metrics['innerH']})"
        )


def assert_backdrop_loaded(page, label: str) -> None:
    page.wait_for_function(
        """() => {
            const img = document.querySelector('img[data-game-backdrop="true"]');
            return Boolean(img && img.complete && img.naturalWidth > 0);
        }""",
        timeout=4000,
    )


def test_viewport(browser, width: int, height: int) -> None:
    tag = f"{width}x{height}"
    print(f"\n=== Testando Viewport {tag} ===")

    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=2,
        is_mobile=True,
        has_touch=True,
    )
    page = context.new_page()

    console_errors: list[str] = []
    page_errors: list[str] = []
    page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))

    page.goto(BASE_URL, wait_until="domcontentloaded")
    splash = page.locator('[data-splash-screen="true"]')
    try:
        splash.wait_for(state="visible", timeout=2500)
        page.wait_for_timeout(300)
        if tag == "360x800":
            page.screenshot(path=str(SCREENSHOT_DIR / "360x800-splash.png"))
        splash.click(force=True, timeout=2000)
    except Exception:
        pass
    page.locator('[data-hub-house-card="true"]').wait_for(state="visible", timeout=5000)
    page.wait_for_timeout(300)
    assert_no_overflow(page, f"{tag} Hub")

    # Valida botões Milkfed Devs, Termos de Uso e Configurações no Hub
    page.locator('[data-hub-dev-btn="true"]').click()
    page.locator('[data-developer-modal="true"]').wait_for(state="visible", timeout=2500)
    page.get_by_role("button", name="Fechar dados do desenvolvedor").click()
    page.wait_for_timeout(200)

    page.locator('[data-hub-terms-btn="true"]').click()
    page.locator('[data-terms-modal="true"]').wait_for(state="visible", timeout=2500)
    page.get_by_role("button", name="Fechar termos de uso").click()
    page.wait_for_timeout(200)

    page.locator('[data-hub-settings-btn="true"]').click()
    page.locator('[data-settings-modal="true"]').wait_for(state="visible", timeout=2500)
    page.wait_for_timeout(200)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-settings.png"))
    page.get_by_role("button", name="Fechar configurações").click()
    page.wait_for_timeout(200)

    # Valida card panorâmico "Minha Casa" (dobro da largura e ~metade da altura) + Loja de Brindes
    house_card = page.locator('[data-hub-house-card="true"]')
    house_card.wait_for(state="visible", timeout=2500)
    game_card = page.locator('[data-hub-game-card="arrows"]')
    house_box = house_card.bounding_box()
    game_box = game_card.bounding_box()
    if not house_box or not game_box:
        raise AssertionError(f"Cards do Hub não encontrados em {tag}")
    width_ratio = house_box["width"] / game_box["width"]
    height_ratio = house_box["height"] / game_box["height"]
    if width_ratio < 1.85:
        raise AssertionError(f"Card Minha Casa não tem largura dupla em {tag}: ratio={width_ratio:.2f}")
    if not (0.38 <= height_ratio <= 0.72):
        raise AssertionError(f"Card Minha Casa não tem ~metade da altura em {tag}: ratio={height_ratio:.2f}")
    if tag == "360x680":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x680-hub.png"))
    elif tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-hub-house.png"))

    house_card.click()
    page.locator('[data-house-shop-modal="true"]').wait_for(state="visible", timeout=2500)
    stage = page.locator('[data-house-stage="true"]')
    stage.wait_for(state="visible", timeout=2500)
    avatar_actor = page.locator('[data-house-actor="avatar"]')
    avatar_actor.wait_for(state="visible", timeout=2500)
    before_avatar_box = avatar_actor.bounding_box()
    stage_box = stage.bounding_box()
    if not before_avatar_box or not stage_box:
        raise AssertionError(f"Palco ou Avatar da Minha Casa não encontrado em {tag}")
    # Toca no lado direito da sala para reposicionar o Avatar
    page.mouse.click(stage_box["x"] + stage_box["width"] * 0.78, stage_box["y"] + stage_box["height"] * 0.80)
    page.wait_for_timeout(320)
    after_avatar_box = avatar_actor.bounding_box()
    if not after_avatar_box or abs(after_avatar_box["x"] - before_avatar_box["x"]) < 20:
        raise AssertionError(f"Avatar não foi reposicionado ao clicar na sala em {tag}")
    page.locator('[data-house-flip-btn="true"]').click()
    page.wait_for_timeout(150)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-house-room.png"))

    page.locator('[data-tab-shop="true"]').click()
    page.wait_for_timeout(220)
    page.locator('[data-shop-cat="avatar"]').wait_for(state="visible", timeout=2000)
    page.locator('[data-shop-cat="outfit"]').wait_for(state="visible", timeout=2000)
    page.locator('[data-shop-cat="pet"]').wait_for(state="visible", timeout=2000)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-shop.png"))
    page.get_by_role("button", name="Fechar minha casa e loja").click()
    page.wait_for_timeout(220)

    # 1. Batalha Naval — Seletor Retrato Mobile (10x15) / Quadrada + Preview translúcido + Rotação ao vivo
    page.get_by_role("button", name="Batalha Naval").click()
    page.wait_for_timeout(200)
    page.locator('[data-grid-format="portrait"]').wait_for(state="visible", timeout=2000)
    page.locator('[data-grid-format="square"]').wait_for(state="visible", timeout=2000)
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Batalha Naval Setup")
    assert_backdrop_loaded(page, f"{tag} Batalha Naval")

    setup_grid = page.locator('[data-board-cols="10"][data-board-rows="15"]')
    setup_grid.wait_for(state="visible", timeout=2500)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-battleship-portrait.png"))

    # Preview na grade já visível em H (único no modo toque inicial)
    preview_svg = page.locator('[data-ship-preview="true"] svg')
    preview_svg.wait_for(state="visible", timeout=3000)
    if preview_svg.get_attribute("data-ship-orientation") != "H":
        raise AssertionError(f"Preview inicial não está em H em {tag}")

    # Move o mouse para dentro do tabuleiro -> exibe SOMENTE o preview centralizado na grade (zero segunda imagem)
    grid_box = page.locator("main div.grid.h-full.w-full").bounding_box()
    if not grid_box:
        raise AssertionError(f"Grid não encontrado em {tag}")
    page.mouse.move(grid_box["x"] + grid_box["width"] * 0.45, grid_box["y"] + grid_box["height"] * 0.45)
    page.wait_for_timeout(120)

    preview_svg.wait_for(state="visible", timeout=3000)
    if page.locator('[data-cursor-ship="true"]').count() != 0:
        raise AssertionError(f"Fantasma duplicado no cursor detectado dentro da grade em {tag}")

    # Gira via teclado 'r' dentro da grade -> gira pelo centro mantendo imagem única na grade
    page.keyboard.press("r")
    page.wait_for_timeout(120)
    if preview_svg.get_attribute("data-ship-orientation") != "V":
        raise AssertionError(f"Preview na grade não girou para V com tecla R em {tag}")
    if page.locator('[data-cursor-ship="true"]').count() != 0:
        raise AssertionError(f"Fantasma duplicado apareceu ao girar na grade em {tag}")

    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-battleship-ghost.png"))

    # Move o mouse para fora da grade (sobre o botão Voltar) -> peça translúcida deve SUMIR completamente
    back_btn = page.get_by_role("button", name="Voltar ao menu")
    bbox = back_btn.bounding_box()
    if not bbox:
        raise AssertionError(f"Botão Voltar não encontrado em {tag}")
    page.mouse.move(bbox["x"] + bbox["width"] / 2, bbox["y"] + bbox["height"] / 2)
    page.wait_for_timeout(120)
    if page.locator('[data-ship-preview="true"]').count() != 0 or page.locator('[data-cursor-ship="true"]').count() != 0:
        raise AssertionError(f"Peça translúcida continuou visível fora do tabuleiro em {tag}")

    # Gira via botão Girar (fora da grade) e retorna ao tabuleiro -> preview reaparece girado para H
    rotate_btn = page.get_by_role("button", name="Girar navio")
    rbox = rotate_btn.bounding_box()
    if not rbox:
        raise AssertionError(f"Botão Girar não encontrado em {tag}")
    page.mouse.move(rbox["x"] + rbox["width"] / 2, rbox["y"] + rbox["height"] / 2)
    page.wait_for_timeout(100)
    if page.locator('[data-ship-preview="true"]').count() != 0:
        raise AssertionError(f"Peça translúcida apareceu fora do tabuleiro no botão Girar em {tag}")
    rotate_btn.click()
    page.wait_for_timeout(100)

    # Fixa o 1º navio (Porta-Aviões 1) e volta para a grade -> próximo (Encouraçado 1) assume o preview em H
    page.get_by_role("button", name="Fixar").click()
    page.wait_for_timeout(150)
    page.mouse.move(grid_box["x"] + grid_box["width"] * 0.42, grid_box["y"] + grid_box["height"] * 0.42)
    page.wait_for_timeout(140)
    preview_svg.wait_for(state="visible", timeout=3000)
    if preview_svg.get_attribute("data-ship-orientation") != "H":
        raise AssertionError(f"Preview na grade não voltou girado para H em {tag}")
    if preview_svg.get_attribute("data-ship-id") != "battleship-1":
        raise AssertionError(
            f"Próximo navio esperado na grade era 'battleship-1', veio {preview_svg.get_attribute('data-ship-id')}"
        )

    # Valida botão de tempo da IA no HUD (padrão 3s) e altera para 1s para acelerar o combate no QA
    ai_time_btn = page.locator('[data-ai-time-btn="true"]')
    ai_time_btn.wait_for(state="visible", timeout=3000)
    if "3s" not in ai_time_btn.inner_text():
        raise AssertionError(f"Tempo padrão da IA esperado '3s', veio '{ai_time_btn.inner_text()}' em {tag}")
    ai_time_btn.click()
    page.wait_for_timeout(100)
    page.locator('[data-ai-time-option="1"]').click()
    page.wait_for_timeout(100)
    if "1s" not in ai_time_btn.inner_text():
        raise AssertionError(f"Tempo configurado da IA esperado '1s', veio '{ai_time_btn.inner_text()}' em {tag}")

    # Arrasta diretamente o Porta-Aviões já fixado para outra região livre da grade (ex.: coluna 1, linha 2)
    placed_carrier = page.locator('[data-placed-ship-id="carrier-1"]')
    placed_carrier.wait_for(state="visible", timeout=3000)
    before_left = placed_carrier.evaluate("el => el.style.left")
    before_top = placed_carrier.evaluate("el => el.style.top")
    cbox = placed_carrier.bounding_box()
    if not cbox:
        raise AssertionError(f"Bounding box de carrier não encontrada em {tag}")

    page.mouse.move(cbox["x"] + cbox["width"] / 2, cbox["y"] + cbox["height"] / 2)
    page.mouse.down()
    page.mouse.move(grid_box["x"] + grid_box["width"] * 0.15, grid_box["y"] + grid_box["height"] * 0.25, steps=8)
    page.wait_for_timeout(80)
    page.mouse.up()
    page.wait_for_timeout(180)

    after_left = placed_carrier.evaluate("el => el.style.left")
    after_top = placed_carrier.evaluate("el => el.style.top")
    if after_left == before_left and after_top == before_top:
        raise AssertionError(
            f"Navio já fixado não moveu ao arrastar em {tag}: ({before_left}, {before_top}) -> ({after_left}, {after_top})"
        )

    # Aleatório + Iniciar Batalha -> valida alternância automática Jogador <-> Computador
    page.get_by_role("button", name="Aleatório").click()
    page.wait_for_timeout(150)
    page.get_by_role("button", name="Iniciar Batalha").click()
    page.wait_for_timeout(250)
    assert_no_overflow(page, f"{tag} Batalha Naval Combate")

    # Na vez do jogador, exibe o Radar de Ataque (Inimigo)
    page.locator('[data-combat-view="enemy"]').wait_for(state="visible", timeout=3000)

    # Valida que a frota do nível Fácil possui 7 navios no placar de combate
    if page.locator('[data-board-tab="player"]').inner_text().find("7/7") == -1:
        raise AssertionError(f"Esperado '7/7' navios no nível Fácil em {tag}")

    # Dispara células até errar na água e acionar a vez do computador
    switched_to_ai = False
    for idx in range(25):
        if page.locator('[data-combat-view="player"]').count() > 0:
            switched_to_ai = True
            break
        btn = page.locator('[aria-label="Radar de ataque inimigo"] button').nth(idx)
        if btn.is_enabled():
            btn.click()
            page.wait_for_timeout(120)
            if (
                page.locator('[aria-label="Radar de ataque inimigo"] button:not([disabled])').count()
                == 0
            ):
                page.locator('[data-combat-view="player"]').wait_for(state="visible", timeout=1500)
                switched_to_ai = True
                break

    if not switched_to_ai:
        raise AssertionError(f"Tela não alternou para a vez do computador em {tag}")

    page.locator('[data-combat-view="player"]').wait_for(state="visible", timeout=3000)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-battleship-ai-turn.png"))

    # Aguarda o computador terminar a jogada (ou tiros extras) e devolver a tela para o jogador
    page.locator('[data-combat-view="enemy"]').wait_for(state="visible", timeout=8000)

    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(250)

    # Valida Extra-Difícil (25x25 com 16 navios) sem overflow na bandeja agrupada e em combate
    page.get_by_role("button", name="Batalha Naval").click()
    page.wait_for_timeout(180)
    page.get_by_role("button", name=re.compile(r"^Extra-Difícil\b")).click()
    page.wait_for_timeout(320)
    assert_no_overflow(page, f"{tag} Batalha Naval Extra-Difícil Setup")
    page.get_by_role("button", name="Aleatório").click()
    page.wait_for_timeout(150)
    page.get_by_role("button", name="Iniciar Batalha").click()
    page.wait_for_timeout(250)
    assert_no_overflow(page, f"{tag} Batalha Naval Extra-Difícil Combate")
    if page.locator('[data-board-tab="player"]').inner_text().find("16/16") == -1:
        raise AssertionError(f"Esperado '16/16' navios no nível Extra-Difícil em {tag}")

    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(250)

    # Paciência Spider: valida Fácil (8 colunas), baralhos completados maiores, 52 cartas reais e animação do Monte
    page.get_by_role("button", name="Paciência Spider").click()
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Paciência Spider Fácil")
    assert_backdrop_loaded(page, f"{tag} Paciência Spider Fácil")
    page.locator('[data-spider-cols="8"]').wait_for(state="visible", timeout=3000)

    # Valida que as imagens reais das cartas carregaram e os 4 slots completados estão maiores (>= 58px)
    page.wait_for_function(
        """() => {
            const imgs = Array.from(document.querySelectorAll('[data-spider-card="true"] img'));
            return imgs.length >= 8 && imgs.every(img => img.complete && img.naturalWidth > 0);
        }""",
        timeout=4000,
    )
    found_box = page.locator('[data-spider-foundations="true"] [data-foundation-slot="0"]').bounding_box()
    if not found_box or found_box["height"] < 58:
        raise AssertionError(f"Área de baralhos completados menor que 58px em {tag}: {found_box}")

    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-spider-easy.png"))
    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(200)

    page.get_by_role("button", name="Paciência Spider").click()
    page.get_by_role("button", name=re.compile(r"^Extra-Difícil\b")).click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Paciência Spider Extra-Difícil")
    page.locator('[data-spider-cols="5"]').wait_for(state="visible", timeout=3000)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-spider-extrahard.png"))
    page.get_by_role("button", name="Monte (5)").click()
    page.wait_for_timeout(850)
    page.get_by_role("button", name="Monte (4)").wait_for(state="visible", timeout=3000)
    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(200)

    # Remova as Setas (Retrato 10x15 + pontas largas + Pause/Sair Derrota/Animação Derrota + 0 overflow)
    page.get_by_role("button", name="Remova as Setas").click()
    page.locator('[data-grid-format="portrait"]').wait_for(state="visible", timeout=2000)
    page.locator('[data-grid-format="square"]').wait_for(state="visible", timeout=2000)
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(300)
    assert_no_overflow(page, f"{tag} Remova as Setas")
    assert_backdrop_loaded(page, f"{tag} Remova as Setas")
    page.locator('[data-arrows-grid="10x15"]').wait_for(state="visible", timeout=2500)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-arrows-portrait.png"))

    page.locator('[data-hud-pause-btn="true"]').click()
    page.locator('[data-pause-modal="true"]').wait_for(state="visible", timeout=2500)
    page.wait_for_timeout(180)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-pause-modal.png"))
    page.locator('[data-pause-resume="true"]').click()
    page.wait_for_timeout(180)

    page.locator('[data-hud-surrender-btn="true"]').click()
    page.locator('[data-surrender-modal="true"]').wait_for(state="visible", timeout=2500)
    page.locator('[data-surrender-confirm="true"]').click()
    page.locator('[data-defeat-animation="true"]').wait_for(state="visible", timeout=2500)
    page.locator('[data-lost-stars-badge="true"]').wait_for(state="visible", timeout=2000)
    page.wait_for_timeout(250)
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-defeat-modal.png"))
    page.get_by_role("button", name="Menu", exact=True).click()
    page.wait_for_timeout(220)

    # Futebol de Botão v2: Pré-Jogo (10 seleções, formações 3/4/5, Bola Curva/Setas, formato 3min) + Campo 1:1 100% Redondo + Extra-Difícil 5x5
    page.get_by_role("button", name="Futebol de Botão").click()
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(300)
    page.locator('[data-soccer-lobby="true"]').wait_for(state="visible", timeout=3000)
    assert_no_overflow(page, f"{tag} Futebol Pré-Jogo")
    page.locator('[data-soccer-team-btn="arg"]').click()
    page.locator('[data-soccer-formation-picker="true"] button').nth(1).click()
    page.locator('[data-soccer-format="3min"]').click()
    curve_toggle = page.locator('[data-soccer-curve-toggle="true"]')
    arrows_toggle = page.locator('[data-soccer-arrows-toggle="true"]')
    curve_toggle.wait_for(state="visible", timeout=2000)
    arrows_toggle.wait_for(state="visible", timeout=2000)
    curve_toggle.click()
    arrows_toggle.click()
    curve_toggle.click()
    arrows_toggle.click()
    page.wait_for_timeout(150)
    assert_no_overflow(page, f"{tag} Futebol Pré-Jogo Pós-Seleção")
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-soccer-lobby.png"))

    page.locator('[data-soccer-start="true"]').click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Futebol Campo Fácil")
    assert_backdrop_loaded(page, f"{tag} Futebol")

    canvas_box = page.locator("main canvas").bounding_box()
    if not canvas_box:
        raise AssertionError(f"Canvas do Futebol não encontrado em {tag}")
    actual_ratio = canvas_box["width"] / canvas_box["height"]
    expected_ratio = 360.0 / 560.0
    if abs(actual_ratio - expected_ratio) > 0.02:
        raise AssertionError(
            f"Proporção do campo distorcida (oval) em {tag}: {actual_ratio:.3f} != {expected_ratio:.3f}"
        )
    if tag == "360x800":
        page.screenshot(path=str(SCREENSHOT_DIR / "360x800-soccer-field.png"))

    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(200)

    # Valida Extra-Difícil 5x5 no Futebol de Botão
    page.get_by_role("button", name="Futebol de Botão").click()
    page.get_by_role("button", name=re.compile(r"^Extra-Difícil\b")).click()
    page.wait_for_timeout(250)
    page.locator('[data-soccer-start="true"]').click()
    page.wait_for_timeout(300)
    assert_no_overflow(page, f"{tag} Futebol Campo Extra-Difícil 5x5")
    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(200)

    context.close()

    if console_errors or page_errors:
        raise AssertionError(
            f"Erros detectados no navegador em {tag}: console={console_errors} page={page_errors}"
        )

    print(f"✅ Viewport {tag} aprovado (Ghost Preview mouse+grade, rotação ao vivo e 0 overflow).")


def main() -> int:
    with sync_playwright() as p:
        try:
            browser = p.chromium.launch(channel="chrome", headless=True)
        except Exception:
            browser = p.chromium.launch(headless=True)

        try:
            test_viewport(browser, 360, 680)
            test_viewport(browser, 360, 800)
            test_viewport(browser, 390, 844)
        finally:
            browser.close()

    print("\n🎉 QA Mobile v6 (360x680, 360x800 e 390x844) 100% APROVADO!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
