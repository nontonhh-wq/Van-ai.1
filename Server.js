const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => res.send("VAN AI backend aktif ✅"));

app.post("/chat", (req, res) => {
  const { message } = req.body;
  res.json({ reply: "Tes berhasil. Kamu bilang: " + message });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log("Jalan di port " + PORT));
