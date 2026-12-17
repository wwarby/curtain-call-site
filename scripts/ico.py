from PIL import Image
im = Image.open('assets/img/favicon-96.png').convert('RGBA')
im.save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
