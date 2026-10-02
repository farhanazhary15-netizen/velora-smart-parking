const fs = require('fs');
let content = fs.readFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/Navbar.jsx', 'utf8');

// Add data attributes to links
content = content.replace('<Link href="#home" className="active">Beranda</Link>', '<Link href="#home" className="active" data-i18n="nav_home">Beranda</Link>');
content = content.replace('<Link href="#parking">Fitur</Link>', '<Link href="#parking" data-i18n="nav_feature">Fitur</Link>');
content = content.replace('<Link href="#how">Cara Kerja</Link>', '<Link href="#how" data-i18n="nav_how">Cara Kerja</Link>');
content = content.replace(/<button className="navbtn" onClick=\{openAdminLogin\}>Masuk Sistem(.*?)<\/button>/, '<button className="navbtn" onClick={openAdminLogin} data-i18n="nav_login">Masuk Sistem +\'</button>');

// Insert the language toggle button near Masuk Sistem
content = content.replace(/<button className="navbtn"/, '<button id="lang-toggle" className="lang-switch" onClick={window.__toggleLanguage}>ID | EN</button>\n      <button className="navbtn"');

// Add the Vanilla JS Logic to the bottom of the file (via a generic useEffect or global script attached to window)
const logic = 
  useEffect(() => {
    // Vanilla JS i18n Logic injected modularly
    if (window.__i18n_initialized) return;
    window.__i18n_initialized = true;

    const dict = {
      ID: {
        nav_home: "Beranda",
        nav_feature: "Fitur",
        nav_how: "Cara Kerja",
        nav_login: "Masuk Sistem +'",
        hero_desc: "Sistem parkir digital Telkom University yang menghubungkan KTM, validasi kendaraan, kapasitas parkir, dan gate dalam satu pengalaman yang modern."
      },
      EN: {
        nav_home: "Home",
        nav_feature: "Features",
        nav_how: "How it Works",
        nav_login: "Login System +'",
        hero_desc: "Telkom University's digital parking system connecting student IDs, vehicle validation, parking capacity, and gates in one modern experience."
      }
    };

    let currentLang = localStorage.getItem('sp_lang') || 'ID';
    
    function updateDOM() {
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (dict[currentLang][key]) {
          el.innerHTML = dict[currentLang][key];
        }
      });
      const btn = document.getElementById('lang-toggle');
      if (btn) btn.innerHTML = currentLang === 'ID' ? 'ID | <span style="opacity:0.5">EN</span>' : '<span style="opacity:0.5">ID</span> | EN';
    }

    window.__toggleLanguage = () => {
      currentLang = currentLang === 'ID' ? 'EN' : 'ID';
      localStorage.setItem('sp_lang', currentLang);
      updateDOM();
    };

    // Run once on load
    setTimeout(updateDOM, 100);
  }, []);
;

content = content.replace(/return \(/, logic + '\n  return (');

fs.writeFileSync('C:/Users/USER/OneDrive/Desktop/Smart Parking Telkom University/web-parking/components/Navbar.jsx', content, 'utf8');
