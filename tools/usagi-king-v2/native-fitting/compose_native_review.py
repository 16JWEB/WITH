"""Compose review comparisons from the attachment and locally rendered images."""
import sys
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageOps

root,prior,attached=map(Path,sys.argv[1:4])
ref=Image.open(attached).convert("RGB")
bg="#1c161d"
heading="#f8d596"
low="#e1d7d4"
font=lambda size: ImageFont.truetype("C:/Windows/Fonts/malgun.ttf",size)
def panel(board,im,x,y,w,h):
    pic=ImageOps.contain(im.convert("RGB"),(w,h),Image.Resampling.LANCZOS)
    board.paste(pic,(x+(w-pic.width)//2,y+(h-pic.height)//2))

board=Image.new("RGB",(1680,697),bg)
pen=ImageDraw.Draw(board)
pen.text((25,14),"임금님 우사기 V2  |  기존 우사기 착용 검수",font=font(34),fill=heading)
entries=[
    ("첨부 원본 시안",ref.crop((0,74,386,720)),"대표 디자인"),
    ("초기 Blender V2",Image.open(prior/"45deg.png"),"초기 룩 개발 모델"),
    ("개선 V2 · OptiX",Image.open(root/"hero.png"),"기존 우사기 메시와 분리형 의상"),
    ("개선 V2 · 실제 월드",Image.open(root/"game-fan.png"),"기존 Royal 부채 모션 및 월드 조명"),
]
for i,(name,pic,note) in enumerate(entries):
    x=25+i*416
    pen.text((x,70),name,font=font(23),fill=heading)
    panel(board,pic,x,109,390,533)
    pen.text((x,656),note,font=font(16),fill=low)
board.save(root/"native-fitting-comparison.png")

board=Image.new("RGB",(1490,748),bg)
pen=ImageDraw.Draw(board)
pen.text((25,14),"정면·측면·후면  |  원본 회전 시안과 동일 방향",font=font(31),fill=heading)
rows=[("정면",(470,37,578,221),"front.png"),
      ("3/4",(601,37,711,221),"three-quarter.png"),
      ("측면",(740,37,845,221),"side.png"),
      ("후면",(864,37,971,221),"back.png")]
for i,(label,crop,file) in enumerate(rows):
    x=23+i*368
    pen.text((x,70),label,font=font(22),fill=heading)
    panel(board,ref.crop(crop),x,100,342,218)
    panel(board,Image.open(root/file),x,332,342,388)
board.save(root/"native-fitting-turnaround.png")

board=Image.new("RGB",(1460,675),bg)
pen=ImageDraw.Draw(board)
pen.text((23,16),"익선관·금사 자수·옥대·사군자 부채",font=font(31),fill=heading)
rows=[("익선관",(1399,32,1521,155),"hat-detail.png"),
      ("곤룡포·옥대",(1144,30,1269,251),"robe-detail.png"),
      ("접부채",(535,290,935,540),"fan-detail.png")]
for i,(label,crop,file) in enumerate(rows):
    x=23+i*483
    pen.text((x,69),label,font=font(22),fill=heading)
    panel(board,ref.crop(crop),x,100,455,184)
    panel(board,Image.open(root/file),x,291,455,367)
board.save(root/"native-fitting-details.png")

board=Image.new("RGB",(1440,574),bg)
pen=ImageDraw.Draw(board)
pen.text((23,14),"실제 월드  |  Royal 부채 타임라인",font=font(31),fill=heading)
for i,(label,still,stamp) in enumerate([
    ("펼침","game-fan.png","1.35초 · 펼침 100%"),
    ("타격","game-tap.png","4.30초 · 펼침 56%"),
    ("접힌 상태","game-folded.png","0.20초 · 펼침 0%"),
]):
    x=22+i*473
    pen.text((x,66),label,font=font(22),fill=heading)
    panel(board,Image.open(root/still),x,99,449,422)
    pen.text((x,537),stamp,font=font(16),fill=low)
board.save(root/"native-fitting-motion-check.png")
