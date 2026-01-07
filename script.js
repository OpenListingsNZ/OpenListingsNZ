// CONSTANTS
const STORAGE_KEY = 'openListings_data';
const DEALER_DB_KEY = 'openListings_dealers';
const AUTH_SESSION_KEY = 'ol_active_session';

// --- HELPER: Time Since ---
function timeSince(date) {
  const seconds = Math.floor((Date.now() - date) / 1000);
  let interval = seconds / 86400; 
  if (interval > 1) return Math.floor(interval) + "d ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + "h ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + "m ago";
  return "Just now";
}

// --- INITIAL DATA SEEDING ---
function initData() {
  // 1. Listings - Create dummy data with staggered times for testing
  if (!localStorage.getItem(STORAGE_KEY)) {
    const now = Date.now();
    const dummyListings = [
      { id: 1, dealerId: 'demo_dealer', vin: 'TEST001', make: 'Toyota', model: 'Corolla', year: 2018, price: 18500, region: 'Auckland', odometer: 45000, images: ['https://placehold.co/600x400?text=Toyota+Corolla'], description: 'Reliable daily driver.', createdAt: now - (1000 * 60 * 5) }, // 5 mins ago
      { id: 2, dealerId: 'private', vin: 'TEST002', make: 'Ford', model: 'Ranger', year: 2020, price: 42000, region: 'Wellington', odometer: 62000, images: ['https://placehold.co/600x400?text=Ford+Ranger'], description: 'Great ute, one owner.', createdAt: now - (1000 * 60 * 60 * 3) }, // 3 hours ago
      { id: 3, dealerId: 'bobs_cars', vin: 'TEST003', make: 'Honda', model: 'Jazz', year: 2016, price: 12500, region: 'Canterbury', odometer: 33000, images: ['https://placehold.co/600x400?text=Honda+Jazz'], description: 'Economical hybrid.', createdAt: now - (1000 * 60 * 60 * 48) } // 2 days ago
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dummyListings));
  }
  // 2. Dealers
  if (!localStorage.getItem(DEALER_DB_KEY)) {
    const dummyDealers = [
      { id: 'citymotors', name: 'City Motors Ltd', email: 'sales@citymotors.co.nz', password: 'password123', apiKey: 'api_cm_8821' },
      { id: 'bobs_cars', name: 'Bob\'s Budget Cars', email: 'bob@cars.co.nz', password: 'password123', apiKey: 'api_bb_9912' }
    ];
    localStorage.setItem(DEALER_DB_KEY, JSON.stringify(dummyDealers));
  }
}
initData();

// --- DATA ACCESS LAYER ---
const DB = {
  getListings: () => JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'),
  saveListings: (data) => localStorage.setItem(STORAGE_KEY, JSON.stringify(data)),
  getDealers: () => JSON.parse(localStorage.getItem(DEALER_DB_KEY) || '[]'),
  saveDealers: (data) => localStorage.setItem(DEALER_DB_KEY, JSON.stringify(data)),
  createDealer: (name, email, password) => {
    const dealers = DB.getDealers();
    const id = name.toLowerCase().replace(/\s+/g, '_') + '_' + Math.floor(Math.random()*1000);
    const newDealer = { id: id, name: name, email: email, password: password, apiKey: `api_${id}_${Date.now().toString(36)}` };
    dealers.push(newDealer);
    DB.saveDealers(dealers);
    return newDealer;
  },
  updateDealer: (id, updatedData) => {
    let dealers = DB.getDealers();
    const index = dealers.findIndex(d => d.id === id);
    if (index !== -1) {
      dealers[index] = { ...dealers[index], ...updatedData };
      DB.saveDealers(dealers);
    }
  },
  deleteDealer: (dealerId) => {
    let dealers = DB.getDealers();
    dealers = dealers.filter(d => d.id !== dealerId);
    DB.saveDealers(dealers);
  }
};

// --- AUTHENTICATION ---
const Auth = {
  login: (emailOrId, password) => {
    const dealers = DB.getDealers();
    const dealer = dealers.find(d => (d.email === emailOrId || d.id === emailOrId) && d.password === password);
    if (dealer) {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(dealer));
      return dealer;
    }
    return null;
  },
  logout: () => {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    window.location.assign('index.html');
  },
  getCurrentUser: () => {
    return JSON.parse(sessionStorage.getItem(AUTH_SESSION_KEY));
  }
};

// --- DOM LOGIC ---
document.addEventListener('DOMContentLoaded', () => {
  const path = window.location.pathname;
  const currentUser = Auth.getCurrentUser();

  // 1. ADMIN PAGE
  if (path.includes('admin.html')) {
    const loginOverlay = document.getElementById('loginOverlay');
    const adminContent = document.getElementById('admin-content');
    const editOverlay = document.getElementById('editDealerOverlay'); // New Edit Modal
    
    // Login Logic
    document.getElementById('loginForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (document.getElementById('adminPassword').value === 'admin2026') {
        loginOverlay.style.display = 'none';
        adminContent.style.display = 'block';
        renderDealerList();
      } else {
        alert('Wrong Password');
      }
    });

    // Create Logic
    document.getElementById('createDealerForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('newDealerName').value;
      const email = document.getElementById('newDealerEmail').value;
      const pass = document.getElementById('newDealerPass').value;
      DB.createDealer(name, email, pass);
      alert('Dealer Account Created!');
      e.target.reset();
      renderDealerList();
    });

    // Edit Logic
    let currentEditId = null;
    window.openEditModal = (id) => {
      const dealer = DB.getDealers().find(d => d.id === id);
      if(!dealer) return;
      currentEditId = id;
      document.getElementById('editDealerName').value = dealer.name;
      document.getElementById('editDealerEmail').value = dealer.email;
      document.getElementById('editDealerPass').value = dealer.password;
      editOverlay.style.display = 'flex';
    };

    window.closeEditModal = () => {
      editOverlay.style.display = 'none';
      currentEditId = null;
    };

    document.getElementById('editDealerForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if(currentEditId) {
        DB.updateDealer(currentEditId, {
          name: document.getElementById('editDealerName').value,
          email: document.getElementById('editDealerEmail').value,
          password: document.getElementById('editDealerPass').value
        });
        alert('Dealer Updated');
        closeEditModal();
        renderDealerList();
      }
    });

    function renderDealerList() {
      const tbody = document.getElementById('dealerTableBody');
      if(!tbody) return;
      tbody.innerHTML = '';
      DB.getDealers().forEach(d => {
        tbody.innerHTML += `
          <tr>
            <td>${d.name}</td>
            <td>${d.email}</td>
            <td><code style="color:#34d399">${d.apiKey}</code></td>
            <td>
              <button onclick="openEditModal('${d.id}')" style="color:#34d399; background:none; border:none; cursor:pointer; margin-right:10px;">Edit</button>
              <button onclick="deleteDealer('${d.id}')" style="color:red; background:none; border:none; cursor:pointer;">Remove</button>
            </td>
          </tr>`;
      });
    }
    window.deleteDealer = (id) => { if(confirm('Delete this dealer account?')) { DB.deleteDealer(id); renderDealerList(); }};
  }

  // 2. DEALER PORTAL
  if (path.includes('dealers.html')) {
    const overlay = document.getElementById('dealerLoginOverlay');
    const content = document.getElementById('dealer-content');

    if (currentUser) {
      overlay.style.display = 'none';
      content.style.display = 'block';
      document.getElementById('dealerNameDisplay').innerText = currentUser.name;
      document.getElementById('apiKeyDisplay').innerText = currentUser.apiKey;
      renderMyInventory();
    }

    document.getElementById('dealerLoginForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('dealerEmail').value;
      const pass = document.getElementById('dealerPass').value;
      if (Auth.login(email, pass)) {
        window.location.reload();
      } else {
        alert('Invalid Credentials');
      }
    });
    document.getElementById('dealerLogoutBtn')?.addEventListener('click', Auth.logout);

    function renderMyInventory() {
      const tbody = document.getElementById('inventoryTableBody');
      const myCars = DB.getListings().filter(c => c.dealerId === currentUser.id);
      document.getElementById('countDisplay').innerText = myCars.length;
      tbody.innerHTML = '';
      if (myCars.length === 0) { tbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:2rem; color:#64748b;">No active listings. Import some vehicles!</td></tr>'; return; }
      myCars.forEach(car => {
        tbody.innerHTML += `<tr><td><div style="font-weight:600; color:white;">${car.year} ${car.make} ${car.model}</div><div style="font-size:0.85rem; color:#64748b;">VIN: ${car.vin || 'N/A'}</div></td><td>$${car.price.toLocaleString()}</td><td>${car.odometer.toLocaleString()}km</td><td><button class="action-btn delete-btn" onclick="removeCar(${car.id})">Remove</button></td></tr>`;
      });
    }
    window.removeCar = (id) => { if (confirm('Remove this listing?')) { const list = DB.getListings().filter(c => c.id !== id); DB.saveListings(list); renderMyInventory(); }};
  }

  // 3. BROWSE PAGE - UPDATED RENDERING
  if (path.includes('browse.html')) {
    const container = document.getElementById('listingsContainer');
    const resultCount = document.getElementById('resultCount');

    function render() {
      if(!container) return;
      
      const q = (document.getElementById('searchInput').value || '').toLowerCase();
      const region = document.getElementById('regionSelect').value;
      const sort = document.getElementById('sortBy').value;
      const minP = Number(document.getElementById('minPrice').value) || 0;
      const maxP = Number(document.getElementById('maxPrice').value) || 9999999;
      const minY = Number(document.getElementById('minYear').value) || 1900;
      const maxY = Number(document.getElementById('maxYear').value) || 2030;

      let list = DB.getListings().filter(item => {
        const text = `${item.make} ${item.model} ${item.year} ${item.description || ''}`.toLowerCase();
        return text.includes(q) &&
               ((!region || region === "All Regions") ? true : item.region === region) &&
               (item.price >= minP && item.price <= maxP) &&
               (item.year >= minY && item.year <= maxY);
      });

      if (sort === 'price_asc') list.sort((a,b) => a.price - b.price);
      if (sort === 'price_desc') list.sort((a,b) => b.price - a.price);
      if (sort === 'newest') list.sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));

      resultCount.innerText = `${list.length} Vehicles Found`;
      container.innerHTML = list.length ? '' : '<div style="grid-column: 1/-1; text-align:center; padding: 4rem; color:#94a3b8; font-size: 1.1rem;">No vehicles match your search.</div>';

      list.forEach((car, index) => {
        const delay = index * 50; 
        const img = (car.images && car.images[0]) ? car.images[0] : 'https://placehold.co/600x400/1e293b/34d399?text=No+Image';
        const timeBadge = timeSince(car.createdAt || Date.now());

        // Added .time-badge span inside .card-img
        container.innerHTML += `
          <div class="listing-card" style="animation: fadeInPage 0.5s ease-out forwards; animation-delay: ${delay}ms; opacity: 0;">
             <div class="card-img" style="background-image: url('${img}'); position: relative;">
                <span class="time-badge" style="position: absolute; top: 10px; right: 10px; background: rgba(15, 23, 42, 0.85); color: #fff; padding: 4px 10px; border-radius: 6px; font-size: 0.75rem; font-weight: 600; backdrop-filter: blur(4px); border: 1px solid rgba(255,255,255,0.1);">
                  ${timeBadge}
                </span>
             </div>
             <div class="card-content">
               <div class="card-header">
                 <h3>${car.year} ${car.make} ${car.model}</h3>
                 <span class="price">$${car.price.toLocaleString()}</span>
               </div>
               <div class="card-details">
                 <span>${car.odometer.toLocaleString()} km</span>
                 <span>•</span>
                 <span>${car.region}</span>
               </div>
               <a href="detail.html?id=${car.id}" class="view-btn">View Details</a>
             </div>
          </div>`;
      });
    }

    // Attach Listeners
    ['searchInput', 'regionSelect', 'sortBy', 'minPrice', 'maxPrice', 'minYear', 'maxYear'].forEach(id => {
      document.getElementById(id)?.addEventListener('input', render);
    });

    // Initial Render
    render();
  }

  // 4. ADD LISTING PAGE
  if (path.includes('add.html')) {
    document.getElementById('addListingForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const newListing = {
        id: Date.now(),
        dealerId: 'private',
        make: document.getElementById('make').value,
        model: document.getElementById('model').value,
        year: Number(document.getElementById('year').value),
        price: Number(document.getElementById('price').value),
        odometer: Number(document.getElementById('odometer').value),
        region: document.getElementById('region').value,
        link: document.getElementById('link').value,
        images: [document.getElementById('imageUrl').value],
        createdAt: Date.now()
      };
      const list = DB.getListings();
      list.unshift(newListing);
      DB.saveListings(list);
      window.location.assign('browse.html');
    });
  }

  // 5. DETAIL PAGE
  if (path.includes('detail.html')) {
    const id = Number(new URLSearchParams(window.location.search).get('id'));
    const car = DB.getListings().find(c => c.id === id);
    if(car) {
      document.getElementById('detailTitle').innerText = `${car.year} ${car.make} ${car.model}`;
      document.getElementById('detailSubtitle').innerText = `${car.make} ${car.model} - ${car.region}`;
      document.getElementById('detailPrice').innerText = `$${car.price.toLocaleString()}`;
      document.getElementById('detailId').innerText = `ID: #${car.id}`;
      document.getElementById('detailDescription').innerText = car.description || "No description available.";
      document.getElementById('detailOdo').innerText = `${car.odometer.toLocaleString()} km`;
      document.getElementById('detailLoc').innerText = car.region;
      document.getElementById('detailBody').innerText = "Sedan/SUV";
      document.getElementById('detailFuel').innerText = "Petrol";
      
      const dealers = DB.getDealers();
      const dealer = dealers.find(d => d.id === car.dealerId);
      document.getElementById('detailDealer').innerText = dealer ? dealer.name : "Private Seller";
      document.getElementById('externalLink').href = car.link || '#';
      const main = document.getElementById('detailImg');
      if(main && car.images?.length) main.src = car.images[0];
    }
  }
});