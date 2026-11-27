module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(200).send("VAN AI backend aktif ✅");
  }
  const message = (req.body && req.body.message) || "";
  if (!message) return res.status(400).json({ reply: "Pesan kosong." });

  try {
    const r = await fetch(process.env.BANGUNWEB_BASE_URL + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + process.env.BANGUNWEB_API_KEY
      },
      body: JSON.stringify({
        model: process.env.BANGUNWEB_MODEL,
        messages: [
          { role: "system", content: "Kamu adalah VAN AI, asisten yang ramah. Jawab dalam bahasa pengguna." },
          { role: "user", content: message }
        ]
      })
    });
    const data = await r.json();
    const reply = data.choices && data.choices[0] && data.choices[0].message.content;
    if (!reply) return res.status(502).json({ reply: "Error dari AI: " + JSON.stringify(data) });
    res.status(200).json({ reply });
  } catch (e) {
    res.status(500).json({ reply: "Server error: " + e.message });
  }
};
