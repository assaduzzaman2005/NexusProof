from pathlib import Path
import pymupdf as pdf,sys,re
folder=Path(sys.argv[1])
folder.mkdir(exist_ok=False)
s=Path(__file__).with_name('check-clearance.ts').read_text(encoding='utf8')
for lang,row in re.findall(r'(\w\w):\s*"([^"]*\|[^"]*)"',s):
 t,v,r,b,o,h,san,c,p,f,a,g,l,u,i=row.split('|')
 doc=pdf.open(); scan=pdf.open()
 for lines in [[p, f+': AB-300',a+': C (AB-300, NID 3333333333)'],[f+': AB-300',g+' NID 3333333333',l,u,i]]:
  page=doc.new_page()
  html='<div style="font-size:19pt;line-height:2">'+ '<br>'.join(lines)+'</div>'
  page.insert_htmlbox(pdf.Rect(38,44,560,800),html)
  pix=page.get_pixmap(matrix=pdf.Matrix(2.5,2.5))
  scan.new_page().insert_image(page.rect,stream=pix.tobytes('png'))
 doc.save(folder/f'{lang}-text.pdf')
 scan.save(folder/f'{lang}-scan.pdf')
print(folder,len(list(folder.glob('*.pdf'))))