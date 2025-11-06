#!/usr/bin/env python3
"""
Create simple placeholder icons for the Chrome extension
"""

from PIL import Image, ImageDraw, ImageFont
import os

def create_icon(size, filename):
    """Create a simple icon with the specified size"""
    # Create a new image with a blue gradient background
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Draw a gradient background
    for i in range(size):
        alpha = int(255 * (1 - i / size))
        color = (102, 126, 234, alpha)  # Blue gradient
        draw.ellipse([2, 2, size-2, size-2], fill=(102, 126, 234, 255))

    # Add a simple chart icon
    chart_size = max(8, size // 4)
    bars = [
        (size//4, size - size//4, chart_size//3, size//3),
        (size//2 - chart_size//6, size - size//4, chart_size//3, size//2),
        (3*size//4 - chart_size//3, size - size//4, chart_size//3, 2*size//3),
    ]

    for x, y, width, height in bars:
        draw.rectangle([x, y-height, x+width, y], fill=(255, 255, 255, 255))

    # Save the image
    img.save(filename, 'PNG')
    print(f"Created {filename} ({size}x{size})")

def main():
    # Create icons directory if it doesn't exist
    if not os.path.exists('icons'):
        os.makedirs('icons')

    # Create icons for different sizes
    sizes = [16, 32, 48, 128]

    for size in sizes:
        create_icon(size, f'icons/icon{size}.png')

if __name__ == '__main__':
    main()