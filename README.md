JANA/1 – serveroá verze pro hráče
Hráč se přihlásí přes prohlížeč. Server mu pošle jen obsah, ke kterému má oprávnění. U zamčeného spisu uvidí v rejstříku pouze název a požadovanou úroveň LAVO. Text, obrázky a 3D model zůstanou na serveru.

Offline soubor ../JANA/JANA-1_ISB_archive_standalone.html je jen pro pro root Obsahuje celý archiv včetně LAVO-1. 

cd JANA_server
npm install
npm start

Otevři http://localhost:3000, 

Pokud má úsek vlastní klíč, terminál nabídne příkaz ODEMKNOUT U1 a vyžádá si ho. Při prvním otevření povoleného úseku se přehraje krátká animace ověření. Při dalším čtení ve stejné relaci se text zobrazí hned.
Úpravy obsahu
Spisy uprav v ../JANA/JANA-1_editor.html. Exportované soubory entries_*.json a jana_data.json zkopíruj do data/ a restartuj server.

Obrázky patří do data/media/. V editoru stačí uvést název souboru, třeba mapinduzi-0.png, každý na samostatný řádek. Server při načtení obrázku ověří oprávnění ke spisu a vhodnost.
Hosting a logy


V logs/<uživatel>.log najdeš přihlášení, zadané příkazy, otevřené spisy, pokusy o odemčení a odhlášení. Aliasy jednoho hráče se zapisují do stejného souboru. Hesla se běžně neukládají. Jejich zápis lze zapnout přes LOG_PASSWORDS=1.

Přihlášení se drží v paměti. Po restartu serveru se uzivatel musí přihlásit znovu.
