"""Renderer for drawing game frames using Pillow."""

from PIL import Image, ImageChops, ImageDraw, ImageFont

from ..constants import NUM_WEEKS, SHIP_POSITION_Y
from .game_state import GameState
from .render_context import RenderContext

WATERMARK_TEXT = "by czl9707/gh-space-shooter"


class Renderer:
    """Renders game state as PIL Images."""
    def __init__(self, game_state: GameState, render_context: RenderContext, watermark: bool = False):
        """
        Initialize renderer.

        Args:
            game_state: The game state to render
            render_context: Rendering configuration and theming
            watermark: Whether to add watermark to frames
        """
        self.game_state = game_state
        self.context = render_context
        self.watermark = watermark

        self.grid_width = NUM_WEEKS * (self.context.cell_size + self.context.cell_spacing)
        self.grid_height = SHIP_POSITION_Y * (self.context.cell_size + self.context.cell_spacing)
        self.width = self.grid_width + 2 * self.context.padding
        top = self.context.padding if self.context.offset_y is None else self.context.offset_y
        self.height = self.grid_height + top + self.context.padding
        self._background, self._mask = self._card()   # profile mod: static card drawn once, reused per frame

    def _card(self):
        """profile mod: rounded card with PCB mounting holes and a header, matching the README's SVG cards.
        Drawn at 4x and downsampled once so the corners and text are anti-aliased."""
        c, k = self.context, 4
        w, h = self.width, self.height
        big = Image.new("RGB", (w * k, h * k), c.page_color or c.background_color)
        d = ImageDraw.Draw(big)
        d.rounded_rectangle([0, 0, w * k - 1, h * k - 1], radius=16 * k, fill=c.background_color,
                            outline=c.border_color or c.grid_color, width=k)
        for x, y in ((16, 16), (w - 16, 16), (16, h - 16), (w - 16, h - 16)):
            d.ellipse([(x - 4) * k, (y - 4) * k, (x + 4) * k, (y + 4) * k], outline=c.border_color or c.grid_color,
                      width=round(1.5 * k))
        if c.title and c.title_font:
            f = ImageFont.truetype(c.title_font, 19 * k)
            d.text((c.padding * k, 40 * k), c.title, font=f, fill=c.text_color, anchor="ls")
            if c.note and c.mono_font:
                m = ImageFont.truetype(c.mono_font, 11 * k)
                d.text(((w - c.padding) * k, 40 * k), c.note, font=m, fill=c.muted_color, anchor="rs")
        mask = Image.new("L", (w * k, h * k), 0)
        ImageDraw.Draw(mask).rounded_rectangle([k, k, w * k - 1 - k, h * k - 1 - k], radius=15 * k, fill=255)
        return big.resize((w, h), Image.LANCZOS), mask.resize((w, h), Image.LANCZOS)

    def render_frame(self) -> Image.Image:
        """
        Render the current game state as an image.

        Returns:
            PIL Image of the current frame
        """
        # Create image with background color (profile mod: the pre-drawn card)
        img = self._background

        # Draw game state
        overlay = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay, "RGBA")
        self.game_state.draw(draw, self.context)

        # Draw watermark if enabled
        if self.watermark:
            self._draw_watermark(draw)

        # profile mod: keep sprites inside the rounded card
        overlay.putalpha(ImageChops.multiply(overlay.getchannel("A"), self._mask))
        combined = Image.alpha_composite(img.convert("RGBA"), overlay)

        return combined.convert("RGB")

    def _draw_watermark(self, draw: ImageDraw.ImageDraw) -> None:
        """Draw watermark text in the bottom-right corner."""
        font = ImageFont.load_default()
        color = (100, 100, 100, 128)  # Semi-transparent gray
        margin = 5

        # Get text bounding box
        bbox = draw.textbbox((0, 0), WATERMARK_TEXT, font=font)
        text_width = bbox[2] - bbox[0]
        text_height = bbox[3] - bbox[1]

        # Position in bottom-right corner
        x = self.width - text_width - margin
        y = self.height - text_height - margin

        draw.text((x, y), WATERMARK_TEXT, font=font, fill=color)
