import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import sqlite3 from 'sqlite3';
import { open } from 'sqlite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { analyzeEthicalUrgency } from './reasoningEngine.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'ethical-delivery-secret-key-2025';

app.use(cors());
app.use(express.json());

// Database Initialization
let db;
(async () => {
    db = await open({
        filename: path.join(__dirname, 'database.sqlite'),
        driver: sqlite3.Database
    });

    await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            name TEXT,
            email TEXT UNIQUE,
            phone TEXT,
            password TEXT,
            role TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS products (
            id TEXT PRIMARY KEY,
            name TEXT,
            category TEXT,
            description TEXT,
            price INTEGER,
            image_url TEXT,
            perishability TEXT
        );

        CREATE TABLE IF NOT EXISTS orders (
            order_id TEXT PRIMARY KEY,
            user_id TEXT,
            user_name TEXT,
            product_id TEXT,
            product_name TEXT,
            product_category TEXT,
            user_description TEXT,
            delivery_mode TEXT,
            ethical_priority TEXT,
            ethical_explanation TEXT,
            product_priority INTEGER,
            user_priority INTEGER,
            admin_priority INTEGER,
            final_priority INTEGER,
            admin_justification TEXT,
            emergency_validity INTEGER DEFAULT 0,
            confidence_score INTEGER DEFAULT 0,
            validity_reason TEXT,
            actual_harm TEXT,
            human_verified INTEGER DEFAULT 0,
            status TEXT DEFAULT 'pending',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
    `);

    // Migration for existing users table
    const userColumns = await db.all("PRAGMA table_info(users)");
    if (!userColumns.map(c => c.name).includes('phone')) {
        await db.exec('ALTER TABLE users ADD COLUMN phone TEXT');
    }

    // Seeding Unique Products (Amazon/Flipkart Style)
    const productCount = await db.get('SELECT COUNT(*) as count FROM products');
    if (productCount.count === 0) {
        const initialProducts = [
            // Medical
            { id: 'm1', name: 'Insulin Vial (Novolog)', category: 'Medical', price: 450, perishability: 'high', desc: 'Fast-acting insulin for diabetes management.', img: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=500' },
            { id: 'm2', name: 'Portable Oxygen Tank', category: 'Medical', price: 2500, perishability: 'high', desc: 'Lightweight oxygen concentrator for emergency respiratory support.', img: 'https://images.unsplash.com/photo-1581595221475-1014fccb9c03?auto=format&fit=crop&q=80&w=500' },
            { id: 'm3', name: 'Cardiac Defibrillator', category: 'Medical', price: 15000, perishability: 'low', desc: 'Automated external defibrillator (AED) for cardiac emergencies.', img: 'https://images.unsplash.com/photo-1628177142898-93e36e4e3a30?auto=format&fit=crop&q=80&w=500' },
            { id: 'm4', name: 'Premium First Aid Kit', category: 'Medical', price: 1200, perishability: 'low', desc: 'Comprehensive medical supplies for trauma and clinical care.', img: 'https://images.unsplash.com/photo-1603398938378-e54eab446fec?auto=format&fit=crop&q=80&w=500' },
            { id: 'm5', name: 'Digital Blood Pressure Monitor', category: 'Medical', price: 2100, perishability: 'low', desc: 'Professional grade BP monitoring with digital readout.', img: 'https://images.unsplash.com/photo-1631549916768-d892b21ee42c?auto=format&fit=crop&q=80&w=500' },

            // Baby Care
            { id: 'b1', name: 'Organic Baby Formula', category: 'BabyCare', price: 850, perishability: 'high', desc: 'Nutrient-rich stage 1 formula for infants.', img: 'https://images.unsplash.com/photo-1555212627-303c723d7f99?auto=format&fit=crop&q=80&w=500' },
            { id: 'b2', name: 'Hypoallergenic Diapers (Newborn)', category: 'BabyCare', price: 1200, perishability: 'medium', desc: 'Eco-friendly, ultra-absorbent diapers for sensitive skin.', img: 'https://images.unsplash.com/photo-1544126592-807daa2b5282?auto=format&fit=crop&q=80&w=500' },
            { id: 'b3', name: 'Baby Monitoring System', category: 'BabyCare', price: 3500, perishability: 'low', desc: 'Wireless video and audio monitor with night vision.', img: 'https://images.unsplash.com/photo-1544126591-5afda042e6a1?auto=format&fit=crop&q=80&w=500' },

            // Groceries / Food
            { id: 'f1', name: 'Premium Basmati Rice (5kg)', category: 'Grocery', price: 750, perishability: 'low', desc: 'Long-grain aged basmati rice for gourmet meals.', img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&q=80&w=500' },
            { id: 'f2', name: 'Extra Virgin Olive Oil (1L)', category: 'Grocery', price: 1200, perishability: 'medium', desc: 'Cold-pressed Italian olive oil.', img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&q=80&w=500' },
            { id: 'f3', name: 'Fresh Organic Milk (2L)', category: 'Grocery', price: 120, perishability: 'high', desc: 'Pasteurized farm-fresh whole milk.', img: 'https://images.unsplash.com/photo-1563636619-e910ef2a844b?auto=format&fit=crop&q=80&w=500' },

            // Electronics (Lifestyle)
            { id: 'e1', name: 'Noise Cancelling Headphones', category: 'Electronics', price: 12999, perishability: 'low', desc: 'Professional audio quality with active noise cancellation.', img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&q=80&w=500' },
            { id: 'e2', name: 'Smart Fitness Watch', category: 'Electronics', price: 4500, perishability: 'low', desc: 'Track your health and activities in real-time.', img: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&q=80&w=500' },
            { id: 'e3', name: 'Portable Bluetooth Speaker', category: 'Electronics', price: 2900, perishability: 'low', desc: 'Waterproof speaker with 20-hour battery life.', img: 'https://images.unsplash.com/photo-1608156639585-34052e859b9f?auto=format&fit=crop&q=80&w=500' },
            { id: 'e4', name: 'Wireless Ergonomic Mouse', category: 'Electronics', price: 1500, perishability: 'low', desc: 'Precision tracking with comfortable grip.', img: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&q=80&w=500' }
        ];

        for (const p of initialProducts) {
            await db.run(
                'INSERT INTO products (id, name, category, description, price, image_url, perishability) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [p.id, p.name, p.category, p.desc, p.price, p.img, p.perishability]
            );
        }
    }

    // Insert fixed credentials if they don't exist
    const fixed = [
        { id: 'tester-id', name: 'Tester', email: 'tester', phone: '0000000000', password: 'test', role: 'user' },
        { id: 'partner-id', name: 'Partner', email: 'partner', phone: '1111111111', password: '123', role: 'partner' },
        { id: 'admin-id', name: 'Admin', email: 'admin', phone: '9999999999', password: 'admin123', role: 'admin' }
    ];

    for (const u of fixed) {
        const hash = await bcrypt.hash(u.password, 10);
        await db.run(
            'INSERT OR IGNORE INTO users (id, name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)',
            [u.id, u.name, u.email, u.phone, hash, u.role]
        );
    }

    console.log('SQLite Database initialized');
})();

// -- AUTH API --

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) return res.status(401).json({ error: 'Invalid credentials' });

        const match = await bcrypt.compare(password, user.password);
        if (!match) return res.status(401).json({ error: 'Invalid credentials' });

        const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
        res.json({
            success: true,
            session: {
                user: { id: user.id, name: user.name, email: user.email, role: user.role },
                token
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/signup', async (req, res) => {
    const { name, email, phone, password } = req.body;
    try {
        const hash = await bcrypt.hash(password, 10);
        const id = Date.now().toString();
        await db.run(
            'INSERT INTO users (id, name, email, phone, password, role) VALUES (?, ?, ?, ?, ?, ?)',
            [id, name, email, phone, hash, 'user']
        );
        const token = jwt.sign({ id, role: 'user' }, JWT_SECRET, { expiresIn: '24h' });
        res.json({
            success: true,
            session: {
                user: { id, name, email, phone, role: 'user' },
                token
            }
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Email already exists or registration failed' });
    }
});

// -- PRODUCTS API --
app.get('/api/products', async (req, res) => {
    try {
        const products = await db.all('SELECT * FROM products');
        res.json(products);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -- ORDERS API --

app.get('/api/orders', async (req, res) => {
    const { userId, role } = req.query;
    try {
        let orders;
        if (role === 'admin' || role === 'partner') {
            orders = await db.all('SELECT * FROM orders ORDER BY final_priority DESC');
        } else {
            orders = await db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId]);
        }
        res.json(orders);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders/analyze', async (req, res) => {
    const { text, category } = req.body;
    try {
        // Fetch historical context for learning (optional enhancement)
        const analysis = analyzeEthicalUrgency(text, category);
        res.json(analysis);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', async (req, res) => {
    const order = req.body;
    try {
        await db.run(`
            INSERT INTO orders (
                order_id, user_id, user_name, product_id, product_name, product_category,
                user_description, delivery_mode, ethical_priority, ethical_explanation,
                product_priority, user_priority, admin_priority, final_priority, 
                emergency_validity, confidence_score, validity_reason, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                order.order_id, order.user_id, order.user_name, order.product_id, order.product_name,
                order.product_category, order.user_description, order.delivery_mode,
                order.ethical_priority, order.ethical_explanation, order.product_priority,
                order.user_priority, order.admin_priority, order.final_priority,
                order.emergency_validity ? 1 : 0, order.confidence_score, order.validity_reason,
                'pending'
            ]
        );

        // Notify Admin and Partner
        await db.run('INSERT INTO notifications (user_id, message, type) VALUES (?, ?, ?)',
            ['admin-id', `New order placed: ${order.product_name}`, 'new_order']);
        await db.run('INSERT INTO notifications (user_id, message, type) VALUES (?, ?, ?)',
            ['partner-id', `New order assigned: ${order.product_name}`, 'new_order']);

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.patch('/api/orders/:id/priority', async (req, res) => {
    const { id } = req.params;
    const { admin_priority, final_priority, admin_justification } = req.body;
    try {
        await db.run(
            'UPDATE orders SET admin_priority = ?, final_priority = ?, admin_justification = ? WHERE order_id = ?',
            [admin_priority, final_priority, admin_justification, id]
        );

        const order = await db.get('SELECT user_id, product_name FROM orders WHERE order_id = ?', [id]);

        // Notify Customer
        await db.run('INSERT INTO notifications (user_id, message, type) VALUES (?, ?, ?)',
            [order.user_id, `Priority updated for your order: ${order.product_name}`, 'priority_update']);

        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -- NOTIFICATIONS API --

app.get('/api/notifications', async (req, res) => {
    const { userId } = req.query;
    try {
        const notifications = await db.all(
            'SELECT * FROM notifications WHERE user_id = ? AND is_read = 0 ORDER BY created_at DESC',
            [userId]
        );
        res.json(notifications);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/notifications/read', async (req, res) => {
    const { userId } = req.body;
    try {
        await db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// -- SYSTEM --

app.get('/api/health', (req, res) => {
    res.json({ status: 'API is running', timestamp: new Date() });
});

if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
        res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
}

app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

