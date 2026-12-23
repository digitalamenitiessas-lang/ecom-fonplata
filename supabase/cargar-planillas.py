"""Convierte las dos planillas en supabase/privado/personas.sql (datos personales: no se versiona)."""
import re, glob, json, os, openpyxl
base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
q = lambda v: 'null' if v in (None, '') else "'" + re.sub(r'\s+', ' ', str(v)).strip().replace("'", "''") + "'"
def hoja(patron):
    f, = glob.glob(os.path.join(base, patron))
    return [r for r in openpyxl.load_workbook(f, data_only=True).worksheets[0].iter_rows(min_row=2, values_only=True) if any(r)]
personas, insc, asis = {}, [], []
RARO = lambda d: not (d and d.isdigit() and 4_000_000 <= int(d) <= 70_000_000)
for r in hoja('Inscriptos*.xlsx'):
    dni = re.sub(r'\D', '', str(r[4] or '')) or None
    k = dni or f'sin-dni-{r[0]}'
    mun = r[7] if r[7] != 'Personal ECOM' else None
    mun = re.sub(r'\s*\(\?\)$', '', mun) if mun else None
    assert k not in personas, k
    personas[k] = dict(dni=dni, nombre=', '.join(x.strip() for x in (r[1], r[2]) if x), emails=sorted({e.lower().strip('.,;') for e in re.findall(r'[^\s,;/|<>()]+@[^\s,;/|<>()]+', str(r[6] or ''))}),
        telefono=r[5], municipio=mun, categoria=r[9], entidad=r[10], condicion=r[11], area=r[12], observaciones=r[17], verificar=RARO(dni) or bool(r[17] and ('DNI' in r[17] or 'solo con apellido' in r[17] or 'municipio' in r[17])))
    insc.append(('2026-saenz-pena', k, None, r[13]))
for r in hoja('asistencia*.xlsx'):
    k = str(r[2]).strip()
    if k not in personas:
        personas[k] = dict(dni=k, nombre=r[3] or 'Sin nombre registrado', emails=[], telefono=None, municipio=None, categoria=None, entidad=None, condicion=None, area=None, observaciones=None, verificar=RARO(k) or not r[3])
    insc.append(('2026-resistencia', k, r[4], 'Planilla de asistencia 12/11/2026'))
    asis += [(k, n + 1) for n in range(5) if r[6 + n] == 'X']
ks = list(personas); ident = {k: f"md5('ecosistema-ia:{k}')::uuid" for k in ks}
out = ['begin;']
out.append('insert into public.personas(id,dni,nombre,emails,telefono,municipio,categoria,entidad,condicion,area,observaciones,verificar) values\n' + ',\n'.join(
    f"({ident[k]},{q(p['dni'])},{q(p['nombre'])},array[{','.join(q(e) for e in p['emails'])}]::text[]," + ','.join(q(p[c]) for c in ('telefono','municipio','categoria','entidad','condicion','area','observaciones')) + f",{str(p['verificar']).lower()})" for k, p in personas.items()) + ';')
out.append('insert into public.inscripciones(id,edicion_id,persona_id,en_listado,fuente) values\n' + ',\n'.join(f"(md5('{e}:{k}')::uuid,'{e}',{ident[k]},{q(l)},{q(f)})" for e, k, l, f in insc) + ';')
out.append('insert into public.asistencias values\n' + ',\n'.join(f"(md5('2026-resistencia:{k}')::uuid,{n})" for k, n in asis) + ';')
out.append('commit;')
os.makedirs(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'privado'), exist_ok=True)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'privado', 'personas.sql'), 'w').write('\n'.join(out))
print(len(personas), 'personas;', len(insc), 'inscripciones;', len(asis), 'asistencias;', sum(p['verificar'] for p in personas.values()), 'a verificar;', sum(not p['emails'] for p in personas.values()), 'sin correo')
