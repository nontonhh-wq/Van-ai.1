module.exports = (req, res) => {
  if (req.method !== "POST") {
    return res.status(200).send("VAN AI backend aktif ✅");
  }
  const message = (req.body && req.body.message) || "";
  // Nanti: cek akun & kuota di Supabase, lalu panggil BangunWeb AI
  res.status(200).json({ reply: "Tes berhasil. Kamu bilang: " + message });
};
