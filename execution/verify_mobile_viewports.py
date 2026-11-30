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

    page.goto(BASE_URL, wait_until="networkidle")
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Hub")

    # 1. Batalha Naval — Preview translúcido no mouse e grade + Rotação ao vivo + Fixação
    page.get_by_role("button", name="Batalha Naval").click()
    page.wait_for_timeout(200)
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Batalha Naval Setup")
    assert_backdrop_loaded(page, f"{tag} Batalha Naval")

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

    # Move o mouse para fora da grade (sobre o botão Girar) -> exibe SOMENTE o fantasma do cursor
    rotate_btn = page.get_by_role("button", name="Girar navio")
    rbox = rotate_btn.bounding_box()
    if not rbox:
        raise AssertionError(f"Botão Girar não encontrado em {tag}")
    page.mouse.move(rbox["x"] + rbox["width"] / 2, rbox["y"] + rbox["height"] / 2)
    page.wait_for_timeout(120)

    cursor_svg = page.locator('[data-cursor-ship="true"] svg')
    cursor_svg.wait_for(state="visible", timeout=3000)
    if page.locator('[data-ship-preview="true"]').count() != 0:
        raise AssertionError(f"Preview na grade não ocultou quando mouse saiu da grade em {tag}")

    # Gira fora da grade -> fantasma do cursor volta para H ao vivo
    rotate_btn.click()
    page.wait_for_timeout(120)
    if cursor_svg.get_attribute("data-ship-orientation") != "H":
        raise AssertionError(f"Fantasma do cursor não girou para H em {tag}")

    # Fixa o 1º navio (Porta-Aviões 1) e valida que o próximo (Encouraçado 1) assumiu o preview único
    page.get_by_role("button", name="Fixar").click()
    page.wait_for_timeout(180)
    if cursor_svg.get_attribute("data-ship-id") != "battleship-1":
        raise AssertionError(
            f"Próximo navio esperado no cursor era 'battleship-1', veio {cursor_svg.get_attribute('data-ship-id')}"
        )
    page.mouse.move(grid_box["x"] + grid_box["width"] * 0.42, grid_box["y"] + grid_box["height"] * 0.42)
    page.wait_for_timeout(120)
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

    # Paciência Spider: valida Fácil (8 colunas) e Extra-Difícil (5 colunas) + cartas Cassino Luxo
    page.get_by_role("button", name="Paciência Spider").click()
    page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
    page.wait_for_timeout(350)
    assert_no_overflow(page, f"{tag} Paciência Spider Fácil")
    assert_backdrop_loaded(page, f"{tag} Paciência Spider Fácil")
    page.locator('[data-spider-cols="8"]').wait_for(state="visible", timeout=3000)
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
    page.wait_for_timeout(200)
    page.get_by_role("button", name="Monte (4)").wait_for(state="visible", timeout=3000)
    page.get_by_role("button", name="Voltar ao menu").click()
    page.wait_for_timeout(200)

    # Checagem rápida dos outros 2 jogos (fundos + 0 overflow)
    for game_name in ["Remova as Setas", "Futebol de Botão"]:
        page.get_by_role("button", name=game_name).click()
        page.get_by_role("button", name=re.compile(r"^Fácil\b")).click()
        page.wait_for_timeout(300)
        assert_no_overflow(page, f"{tag} {game_name}")
        assert_backdrop_loaded(page, f"{tag} {game_name}")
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
            test_viewport(browser, 360, 800)
            test_viewport(browser, 390, 844)
        finally:
            browser.close()

    print("\n🎉 QA Mobile v5 (360x800 e 390x844) 100% APROVADO!")
    return 0


if __name__ == "__main__":
    sys.exit(main())
