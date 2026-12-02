import React from 'react';

/**
 * Penangkap galat (error boundary).
 * Kalau ada komponen di dalamnya yang error saat ditampilkan, yang muncul adalah pesan ini,
 * bukan seluruh halaman menjadi kosong. Detail error juga ditampilkan untuk membantu debugging.
 *
 * Pemakaian: <PenangkapGalat onTutup={...}> ...komponen... </PenangkapGalat>
 */
export class PenangkapGalat extends React.Component {
  constructor(props) {
    super(props);
    this.state = { galat: null, tumpukan: '' };
  }

  static getDerivedStateFromError(galat) {
    return { galat };
  }

  componentDidCatch(galat, info) {
    console.error(`Komponen error di bagian "${this.props.nama || '-'}":`, galat, info?.componentStack);
    // 4 baris pertama component stack = komponen yang paling dekat dengan sumber error
    const tumpukan = String(info?.componentStack || '').trim().split('\n').slice(0, 4).map((b) => b.trim()).join('\n');
    this.setState({ tumpukan });
  }

  render() {
    const { galat } = this.state;
    if (!galat) return this.props.children;

    return (
      <div role="alert" className="bg-permukaan border border-rose-200 rounded-2xl p-6 space-y-3 text-cokelat-tua">
        <h3 className="text-base font-bold text-rose-800">
          Terjadi kesalahan saat menampilkan {this.props.nama ? `bagian "${this.props.nama}"` : 'bagian ini'}
        </h3>
        <p className="text-sm text-cokelat-tua/80">
          Coba tutup lalu buka lagi, atau muat ulang halaman. Kalau masih terjadi, kirim tulisan di bawah ini ke tim.
        </p>
        <pre className="text-[11px] bg-latar border border-garis rounded-lg p-3 overflow-x-auto whitespace-pre-wrap">
          {String(galat?.message || galat)}
          {this.state.tumpukan ? `\n\n${this.state.tumpukan}` : ''}
        </pre>
        <div className="flex gap-2">
          {this.props.onTutup && (
            <button
              type="button"
              onClick={() => { this.setState({ galat: null }); this.props.onTutup(); }}
              className="px-4 py-2 rounded-xl border border-garis text-xs font-semibold hover:bg-latar cursor-pointer"
            >
              Tutup
            </button>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-xl bg-marun text-permukaan text-xs font-bold cursor-pointer"
          >
            Muat Ulang Halaman
          </button>
        </div>
      </div>
    );
  }
}

export default PenangkapGalat;
