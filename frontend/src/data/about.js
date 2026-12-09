// Konten halaman Tentang. Sumber: website resmi www.putrimas.com (Tentang Kami, Keunggulan
// Kami, Mitra Kami) dan halaman "Visi & Misi" di katalog PDF Kelompok Tenun Putri Mas.
// Foto & logo mitra disimpan lokal di public/images/{tentang,mitra}/.

export const PROFILE = {
  founded: "Agustus 2014",
  weavers: 55,
  owner: {
    name: "dr. Luh Wayan Sriadi",
    role: "Owner Tenun PutriMas",
    photo: "/images/tentang/pemilik.jpg",
  },
  paragraphs: [
    "Tenun PutriMas berdiri pada Agustus 2014 sebagai pusat produksi, pengembangan, dan pelestarian songket Jembrana. Dalam produksinya, Tenun PutriMas menerapkan prinsip berkelanjutan: bahan bersumber dari alam dan ramah lingkungan.",
    "Kami memproduksi edisi eksklusif dan terbatas. Setiap detail kecil dipilih dengan cermat untuk menghasilkan kualitas terbaik, mulai dari kain songket Jembrana hingga produk diversifikasi seperti busana siap pakai, dekorasi rumah, masker, dan aksesori.",
    "Kelompok ini dibentuk untuk melestarikan budaya warisan leluhur sekaligus memberdayakan masyarakat sekitar, khususnya perempuan, agar lebih produktif dan ikut menggerakkan perekonomian. Saat ini 55 penenun tergabung di Kelompok Tenun PutriMas; mereka adalah ibu-ibu rumah tangga di lingkungan sekitar.",
  ],
};

/** Visi & misi kelompok (katalog PDF, halaman 2). */
export const MISSIONS = [
  {
    icon: "account_balance",
    tone: "bg-primary-soft text-primary",
    title: "Pelestarian Budaya",
    body: "Bergerak dalam produksi dan pengembangan songket Jembrana sebagai upaya melestarikan warisan nenek moyang.",
  },
  {
    icon: "diversity_3",
    tone: "bg-accent text-accent-foreground",
    title: "Pemberdayaan Wanita",
    body: "Memberdayakan perempuan di sekitar studio agar lebih produktif, menambah ekonomi keluarga, dan ikut menggerakkan perekonomian masyarakat.",
  },
  {
    icon: "lightbulb",
    tone: "bg-secondary text-foreground",
    title: "Ekonomi Kreatif",
    body: "Selain kain songket, kami mengembangkan produk fashion dari modifikasi songket Jembrana: semi jas, blazer, kemeja, dompet, tas, clutch, hingga wedges.",
  },
  {
    icon: "eco",
    tone: "bg-primary-soft text-tertiary",
    title: "Back to Nature",
    body: "Mengembangkan produk yang kembali ke alam dengan pewarna dari tumbuhan sekitar, seperti daun jati, daun jambu, mahoni, dan indigo.",
  },
];

/** Keunggulan Kami (www.putrimas.com). */
export const STRENGTHS = [
  {
    icon: "recycling",
    title: "Sustainable Fashion",
    body: "Bertanggung jawab kepada konsumen lewat kain dan pewarna yang ramah di kulit, kepada lingkungan lewat produksi yang tidak mengotori alam, dan kepada para penenunnya.",
  },
  {
    icon: "history_edu",
    title: "Pelestarian Budaya",
    body: "Menjaga tradisi tenun songket dari generasi ke generasi agar tidak tergerus zaman.",
  },
  {
    icon: "checkroom",
    title: "Pengembangan Songket",
    body: "Mengembangkan produk turunan songket, seperti kemeja dan blazer, agar dapat diterima semua kalangan.",
  },
  {
    icon: "workspace_premium",
    title: "Inovasi",
    body: "Pusat pengembangan dan pelestarian Songket Negara tanpa sambungan dengan alat tenun cag-cag yang diperlebar. Beberapa motifnya sudah terdaftar HKI.",
  },
];

/**
 * Etika Pengrajin & Garansi Keaslian (tautan di footer). Disusun hanya dari fakta yang sudah ada
 * di website (profil, visi misi, keunggulan). Tidak menjanjikan retur/pengembalian dana: kebijakan
 * tertulis seperti itu harus dikonfirmasi dulu ke UMKM sebelum ditambahkan.
 */
export const COMMITMENTS = [
  {
    id: "etika-pengrajin",
    icon: "diversity_3",
    title: "Etika Pengrajin",
    intro: "Cara kami bekerja dengan para penenun dan alam di sekitar studio.",
    points: [
      "Dikerjakan oleh 55 penenun perempuan, ibu-ibu rumah tangga di lingkungan studio, sehingga setiap pembelian ikut menambah penghasilan keluarga mereka.",
      "Ditenun dengan tangan memakai alat tenun tradisional cag-cag, bukan mesin.",
      "Memakai pewarna dari tumbuhan sekitar (daun jati, daun jambu, mahoni, indigo) dan proses produksi yang tidak mengotori lingkungan.",
      "Menjaga motif warisan Jembrana; beberapa motif karya PutriMas sudah terdaftar HKI.",
    ],
  },
  {
    id: "garansi-keaslian",
    icon: "verified",
    title: "Garansi Keaslian",
    intro: "Yang kami jamin untuk setiap kain dan produk PutriMas.",
    points: [
      "Asli tenun tangan penenun PutriMas di Jembrana: bukan kain cetak (printing) bermotif songket dan bukan tenunan mesin.",
      "Dibuat satu per satu dalam edisi terbatas, sehingga warna dan motif tiap kain bisa sedikit berbeda. Itulah tanda buatan tangan.",
      "Ingin memastikan? Minta foto atau video detail kain lewat WhatsApp, atau datang langsung ke studio sebelum membeli.",
      "Pesan hanya melalui kontak resmi di halaman Kontak agar terhindar dari produk tiruan.",
    ],
  },
];

/** Foto pendamping bagian Keunggulan: produk inovasi Songket Negara tanpa sambungan. */
export const STRENGTH_IMAGE = {
  src: "/images/produk/songket-negara-kausa-karana/01.jpg",
  alt: "Songket Negara Kausa Karana, songket tanpa sambungan karya Tenun PutriMas",
};

export const GALLERY = [
  {
    src: "/images/tentang/kegiatan-menenun.jpg",
    alt: "Penenun PutriMas memperagakan cara menenun songket di hadapan tamu",
    caption: "Demonstrasi menenun songket",
  },
  {
    src: "/images/tentang/model-kebaya-songket.jpg",
    alt: "Model mengenakan kebaya dengan selendang songket PutriMas",
    caption: "Kebaya & selendang songket",
  },
  {
    src: "/images/tentang/model-songket.jpg",
    alt: "Model memperlihatkan kain songket bermotif PutriMas",
    caption: "Songket motif taburan",
  },
];

/** Mitra Kami (www.putrimas.com). Logo milik masing-masing lembaga. */
export const PARTNERS = [
  { name: "Pemkab Jembrana", logo: "/images/mitra/pemkab-jembrana.jpg" },
  { name: "Bank Indonesia", logo: "/images/mitra/bank-bi.jpg" },
  { name: "PT Angkasa Pura (Persero)", logo: "/images/mitra/angkasa-pura.jpg" },
  { name: "Kementerian Perindustrian RI", logo: "/images/mitra/kementerian-perindustrian.jpg" },
  { name: "Dewan Kerajinan Nasional Indonesia", logo: "/images/mitra/dekranas.jpg" },
  { name: "Sarinah", logo: "/images/mitra/sarinah.jpg" },
];
