"""Buat/segarkan data dictionary dari CSV yang ada.

Membaca data_clean/, db_seed/, data_ai/ (nama file yang sama hanya dicatat sekali, urutan prioritas seperti itu).
Tipe, contoh, jumlah kosong, dan nilai unik (jika <= 8) dihitung otomatis dari data.
Kolom arti, catatan, dan sumber_data dipertahankan dari data_dictionary.xlsx lama bila (file, kolom) cocok;
sel arti yang masih kosong ditandai kuning agar mudah dilengkapi.

Jalankan dari folder ini:  python kerangka_dictionary.py   ->   data_dictionary_otomatis.xlsx
"""
import os
import pandas as pd
from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side

FOLDERS = ['data_clean', 'db_seed', 'data_ai']
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAMA, KELUAR = 'docs/data_dictionary.xlsx', 'docs/data_dictionary_otomatis.xlsx'
KOLOM = ['file', 'kolom', 'tipe', 'contoh', 'nilai_kosong', 'nilai_unik', 'arti', 'catatan', 'sumber_data']


def muat_lama(path=LAMA):
    if not os.path.exists(path):
        return {}
    wb = load_workbook(path)
    ws = wb['Kamus_Kolom'] if 'Kamus_Kolom' in wb.sheetnames else wb.active
    kepala = [c.value for c in ws[1]]
    if 'arti' not in kepala:
        return {}
    i = {k: kepala.index(k) for k in ('file', 'kolom', 'arti', 'catatan', 'sumber_data') if k in kepala}
    return {(r[i['file']], r[i['kolom']]): (r[i['arti']], r[i['catatan']] if 'catatan' in i else None,
                                            r[i['sumber_data']] if 'sumber_data' in i else None)
            for r in ws.iter_rows(min_row=2, values_only=True) if r[i['file']]}


def bangun(deskripsi=None):
    deskripsi = {**(deskripsi or {}), **{k: v for k, v in muat_lama().items() if v[0]}}
    sudah, kolom, ringkas = set(), [], []
    for fol in FOLDERS:
        if not os.path.isdir(fol):
            continue
        for nama in sorted(os.listdir(fol)):
            if not nama.endswith('.csv') or nama in sudah:
                continue
            sudah.add(nama)
            df = pd.read_csv(os.path.join(fol, nama))
            path = f'{fol}/{nama}'
            ringkas.append({'file': path, 'jumlah_baris': len(df), 'jumlah_kolom': df.shape[1]})
            for c in df.columns:
                s = df[c].dropna()
                unik = sorted(s.unique().tolist()) if 0 < s.nunique() <= 8 else ''
                arti, cat, sumber = deskripsi.get((path, c), ('', '', None))
                kolom.append({'file': path, 'kolom': c, 'tipe': str(df[c].dtype), 'contoh': s.iloc[0] if len(s) else '',
                              'nilai_kosong': int(df[c].isna().sum()), 'nilai_unik': ', '.join(map(str, unik)) if unik != '' else '',
                              'arti': arti or '', 'catatan': cat or '', 'sumber_data': sumber or 'dummy'})
    return pd.DataFrame(ringkas), pd.DataFrame(kolom, columns=KOLOM)


def tulis(ringkas, kolom, path=KELUAR):
    wb = Workbook()
    tipis = Side(style='thin', color='BFBFBF'); garis = Border(left=tipis, right=tipis, top=tipis, bottom=tipis)
    kuning = PatternFill('solid', start_color='FFF2CC')
    for nama, df, lebar in [('Ringkasan_File', ringkas, [44, 14, 14]),
                            ('Kamus_Kolom', kolom, [34, 28, 10, 24, 12, 30, 52, 62, 32])]:
        ws = wb.active if nama == 'Ringkasan_File' else wb.create_sheet(nama)
        ws.title = nama
        ws.append(list(df.columns))
        for r in df.itertuples(index=False):
            ws.append([None if (isinstance(v, float) and pd.isna(v)) else v for v in r])
        for c in ws[1]:
            c.font, c.fill = Font(name='Arial', bold=True, color='FFFFFF'), PatternFill('solid', start_color='305496')
        for row in ws.iter_rows(min_row=2):
            for c in row:
                c.font = Font(name='Arial'); c.alignment = Alignment(wrap_text=True, vertical='top'); c.border = garis
        for i, w in enumerate(lebar):
            ws.column_dimensions[chr(65 + i)].width = w
        ws.freeze_panes = 'A2'; ws.auto_filter.ref = ws.dimensions
        if nama == 'Kamus_Kolom':
            ia = list(df.columns).index('arti') + 1
            for r in range(2, ws.max_row + 1):
                if not ws.cell(r, ia).value:
                    ws.cell(r, ia).fill = kuning
    wb.save(path)


def main(deskripsi=None, keluar=KELUAR):
    ringkas, kolom = bangun(deskripsi)
    tulis(ringkas, kolom, keluar)
    print(ringkas.to_string(index=False))
    print(f'\n{len(kolom)} kolom; {int((kolom.arti == "").sum())} kolom belum punya arti (sel kuning). Hasil: {keluar}')


if __name__ == '__main__':
    main()
