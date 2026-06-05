app.use('/api', (req, res) => res.status(404).json({ error: 'API ucu bulunamadı' }));

// SPA fallback
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => console.log(`Sunucu: http://localhost:${PORT}`));
