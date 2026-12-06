"""Rendering context for drawable objects."""

from dataclasses import dataclass
from typing import Tuple


@dataclass
class RenderContext:
    """
    Context providing rendering helpers and constants to drawable objects.

    This encapsulates all the information needed to render game objects,
    including colors, sizes, and helper functions. Can be extended for theming.
    """

    # Size constants
    cell_size: int
    cell_spacing: int
    padding: int

    # Colors - can be customized for different themes
    background_color: Tuple[int, int, int]
    grid_color: Tuple[int, int, int]
    ship_color: Tuple[int, int, int]
    bullet_color: Tuple[int, int, int]
    enemy_colors: dict[int, Tuple[int, int, int]]  # Maps health level to color
    # profile mod: stars tinted per theme (white on dark, slate on light), grid pushed below a header
    star_color: Tuple[int, int, int] = (255, 255, 255)
    offset_y: int | None = None
    page_color: Tuple[int, int, int] | None = None   # colour outside the rounded card corners
    border_color: Tuple[int, int, int] | None = None
    text_color: Tuple[int, int, int] = (230, 237, 243)
    muted_color: Tuple[int, int, int] = (139, 152, 165)
    accent_color: Tuple[int, int, int] = (45, 212, 191)
    title: str = ""          # header line drawn above the grid (profile mod)
    note: str = ""
    title_font: str | None = None
    mono_font: str | None = None

    def get_cell_position(self, x: float, y: float) -> tuple[float, float]:
        """
        Get the pixel position (x, y) for a grid coordinate.

        Args:
            x: Week position (0-51, can be fractional for smooth animation)
            y: Day position (0-6, can be fractional for smooth animation)

        Returns:
            Tuple of (x, y) pixel coordinates
        """
        return (
            self.padding + x * (self.cell_size + self.cell_spacing),
            (self.padding if self.offset_y is None else self.offset_y) + y * (self.cell_size + self.cell_spacing),
        )

    @staticmethod
    def darkmode() -> "RenderContext":
        """Predefined dark mode rendering context."""
        return RenderContext(
            cell_size=12,
            cell_spacing=3,
            padding=40,
            background_color=(13, 17, 23),
            grid_color=(22, 27, 34),
            enemy_colors={1: (0, 109, 50), 2: (38, 166, 65), 3: (57, 211, 83), 4: (87, 242, 135)},
            ship_color=(68, 147, 248),
            bullet_color=(255, 223, 0),
        )

    @staticmethod
    def circuit(theme: str) -> "RenderContext":
        """profile mod: the README's "Circuit Lab" palette (profile/render.py THEMES)."""
        rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
        if theme == "dark":
            return RenderContext(
                cell_size=12, cell_spacing=3, padding=30, offset_y=62,
                background_color=rgb("#0B0F14"), page_color=rgb("#0D1117"), border_color=rgb("#1F2A36"),
                grid_color=rgb("#161E28"),
                enemy_colors={1: rgb("#0E4D47"), 2: rgb("#14806F"), 3: rgb("#2DD4BF"), 4: rgb("#FBBF24")},
                ship_color=rgb("#FB7185"), bullet_color=rgb("#FBBF24"), star_color=(255, 255, 255),
                text_color=rgb("#E6EDF3"), muted_color=rgb("#8B98A5"), accent_color=rgb("#2DD4BF"),
            )
        return RenderContext(
            cell_size=12, cell_spacing=3, padding=30, offset_y=62,
            background_color=rgb("#FFFFFF"), page_color=rgb("#FFFFFF"), border_color=rgb("#D0D7DE"),
            grid_color=rgb("#EEF1F4"),
            enemy_colors={1: rgb("#99F6E4"), 2: rgb("#2DD4BF"), 3: rgb("#0F766E"), 4: rgb("#B45309")},
            ship_color=rgb("#BE123C"), bullet_color=rgb("#B45309"), star_color=rgb("#59636E"),
            text_color=rgb("#1F2328"), muted_color=rgb("#59636E"), accent_color=rgb("#0F766E"),
        )
