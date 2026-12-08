const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'KTX_B5_HUST_SECRET_2026';
const DB_FILE = path.join(__dirname, 'ktx_b5_db.json');

app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const DEFAULT_DATA = {
    managerAccount: {
        username: 'quanly_b5',
        password: 'AdminB5@2026',
        email: 'huy.lv2414174@sis.hust.edu.vn',
        name: 'Cô Quản lý Tòa nhà B5',
        role: 'manager'
    },
    rooms: [
        { id: 'B5-101', floor: 1, type: 'Phòng 6 người', capacity: 6, status: 'Còn trống', assets: '1 Điều hòa, 1 Bình nóng lạnh, 3 Giường tầng, 1 Wifi, 6 Tủ sắt' },
        { id: 'B5-102', floor: 1, type: 'Phòng 4 người', capacity: 4, status: 'Còn trống', assets: '1 Điều hòa, 1 Bình nóng lạnh, 2 Giường tầng, 1 Wifi, 4 Tủ sắt' },
        { id: 'B5-201', floor: 2, type: 'Phòng 8 người', capacity: 8, status: 'Còn trống', assets: '2 Quạt trần, 1 Bình nóng lạnh, 4 Giường tầng, 1 Wifi' },
        { id: 'B5-202', floor: 2, type: 'Phòng 6 người', capacity: 6, status: 'Đang bảo trì', assets: 'Đang bảo dưỡng hệ thống ống nước & vòi sen' }
    ],
    students: [
        { mssv: '202414174', name: 'Lê Văn Huy', email: 'huy.lv2414174@sis.hust.edu.vn', className: 'Điện tử 10-K69', room: 'B5-101', phone: '0988123456', username: '202414174', password: 'sv123456', status: 'Đang ở', checkoutNote: '' },
        { mssv: '202414138', name: 'Trần Thái Hợp', email: 'hop.tt2414138@sis.hust.edu.vn', className: 'Điện tử 10-K69', room: 'B5-101', phone: '0977654321', username: '202414138', password: 'sv123456', status: 'Đang ở', checkoutNote: '' },
        { mssv: '202415201', name: 'Nguyễn Minh Tuấn', email: 'tuan.nm2415201@sis.hust.edu.vn', className: 'Tự động hóa 02-K69', room: 'B5-102', phone: '0912333444', username: '202415201', password: 'sv123456', status: 'Đang ở', checkoutNote: '' }
    ],
    repairs: [
        { id: 'SC001', room: 'B5-101', asset: 'Vòi sen / Nước', desc: 'Vòi sen phòng tắm bị rò nước mạnh', image: '', reporter: 'Lê Văn Huy (202414174)', date: '14/10/2026', status: 'Đang xử lý', reply: 'Đã cử thợ kỹ thuật lên tầng 1 kiểm tra' },
        { id: 'SC002', room: 'B5-102', asset: 'Điều hòa', desc: 'Điều hòa bật không mát, báo đèn nhấp nháy', image: '', reporter: 'Nguyễn Minh Tuấn (202415201)', date: '15/10/2026', status: 'Đang chờ', reply: 'Chưa phản hồi' }
    ],
    feedbacks: [
        { id: 'PA01', student: 'Lê Văn Huy (202414174)', title: 'Đề xuất bổ sung thêm máy giặt tầng 1', content: 'Cuối tuần máy giặt khu B5 thường xuyên quá tải, mong BQL bổ sung thêm.', date: '12/10/2026', status: 'Đã giải quyết', response: 'BQL đã ghi nhận và lên kế hoạch lắp thêm 2 máy giặt vào tháng tới.' }
    ],
    bills: [
        { id: 'HD1001', room: 'B5-101', month: '10/2026', roomFee: 900000, utilFee: 320000, status: 'Chưa thanh toán' },
        { id: 'HD1002', room: 'B5-102', month: '10/2026', roomFee: 800000, utilFee: 280000, status: 'Chờ xác nhận' }
    ],
    notices: [
        { id: 'TB01', title: 'Kiểm tra định kỳ hệ thống PCCC và Bình nóng lạnh tòa B5', target: 'Toàn bộ KTX B5', content: 'Ban quản lý tòa B5 phối hợp cùng bộ phận kỹ thuật kiểm tra thiết bị điện và PCCC tại tất cả các phòng vào 08:30 sáng Thứ Bảy.', date: '15/10/2026' }
    ]
};

function compareRoomAsc(a, b) {
    return String(a || '').localeCompare(String(b || ''), 'vi', { numeric: true, sensitivity: 'base' });
}

function sortAndSyncDB(dataObj) {
    dataObj.students.forEach(s => {
        const rm = String(s.room || 'B5-101').trim();
        if (rm && s.status !== 'Đã trả phòng' && !dataObj.rooms.some(r => r.id.toLowerCase() === rm.toLowerCase())) {
            const floorGuess = rm.includes('-') && rm.split('-')[1] ? parseInt(rm.split('-')[1][0], 10) || 1 : 1;
            dataObj.rooms.push({
                id: rm, floor: floorGuess, type: 'Phòng 6 người', capacity: 6,
                status: 'Còn trống', assets: '1 Điều hòa, 1 Bình nóng lạnh, 3 Giường tầng, 1 Wifi, 6 Tủ sắt'
            });
        }
    });

    dataObj.rooms.sort((a, b) => compareRoomAsc(a.id, b.id));
    dataObj.rooms.forEach(r => {
        if (r.status !== 'Đang bảo trì') {
            const count = dataObj.students.filter(s => s.room === r.id && (s.status === 'Đang ở' || s.status === 'Chờ duyệt trả phòng')).length;
            r.status = count >= (r.capacity || 6) ? 'Đã đầy' : 'Còn trống';
        }
    });

    dataObj.students.sort((a, b) => {
        const cmpR = compareRoomAsc(a.room, b.room);
        if (cmpR !== 0) return cmpR;
        return String(a.mssv || '').localeCompare(String(b.mssv || ''), 'vi', { numeric: true });
    });
}

function readDB() {
    if (!fs.existsSync(DB_FILE)) {
        const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
        sortAndSyncDB(fresh);
        fs.writeFileSync(DB_FILE, JSON.stringify(fresh, null, 2), 'utf-8');
        return fresh;
    }
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

function writeDB(dataObj) {
    sortAndSyncDB(dataObj);
    fs.writeFileSync(DB_FILE, JSON.stringify(dataObj, null, 2), 'utf-8');
}

function getScopedDB(fullDB, user) {
    if (user.role === 'manager') return fullDB;
    return {
        managerAccount: null,
        rooms: fullDB.rooms,
        students: fullDB.students.filter(s => s.username === user.username),
        repairs: fullDB.repairs.filter(r => r.room === user.room),
        feedbacks: fullDB.feedbacks,
        bills: fullDB.bills.filter(b => b.room === user.room),
        notices: fullDB.notices.filter(n => n.target === 'Toàn bộ KTX B5' || n.target === `Phòng ${user.room}`)
    };
}

function verifyToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Chưa đăng nhập hoặc thiếu Token!' });

    try {
        req.user = jwt.verify(token, JWT_SECRET);
        next();
    } catch (e) {
        return res.status(403).json({ message: 'Phiên đăng nhập hết hạn!' });
    }
}

// ==================== API ĐĂNG NHẬP & QUÊN MẬT KHẨU ====================
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    const db = readDB();
    const u = String(username || '').trim();
    const p = String(password || '');

    if (u === db.managerAccount.username && p === db.managerAccount.password) {
        const user = {
            username: db.managerAccount.username,
            name: db.managerAccount.name,
            email: db.managerAccount.email,
            role: 'manager'
        };
        const token = jwt.sign(user, JWT_SECRET, { expiresIn: '12h' });
        return res.json({ token, user, db: getScopedDB(db, user) });
    }

    const stu = db.students.find(s => s.username === u && s.password === p);
    if (stu) {
        const user = {
            username: stu.username,
            mssv: stu.mssv,
            name: stu.name,
            email: stu.email,
            room: stu.room,
            role: 'student'
        };
        const token = jwt.sign(user, JWT_SECRET, { expiresIn: '12h' });
        return res.json({ token, user, db: getScopedDB(db, user) });
    }

    return res.status(401).json({ message: 'Tên đăng nhập hoặc mật khẩu không đúng!' });
});

app.post('/api/auth/forgot-password', (req, res) => {
    const emailInput = String(req.body.email || '').trim().toLowerCase();
    const db = readDB();
    const matchedAccounts = [];

    if (db.managerAccount.email.toLowerCase() === emailInput) {
        matchedAccounts.push({
            roleName: 'Cô Quản lý Tòa nhà B5',
            username: db.managerAccount.username,
            password: db.managerAccount.password
        });
    }
    db.students.forEach(s => {
        if ((s.email || '').toLowerCase() === emailInput) {
            matchedAccounts.push({
                roleName: `Sinh viên ${s.name} (Phòng ${s.room})`,
                username: s.username,
                password: s.password
            });
        }
    });

    if (matchedAccounts.length === 0) {
        return res.status(404).json({ message: 'Không tìm thấy tài khoản nào gắn với email này!' });
    }
    return res.json({ matchedAccounts });
});

// ==================== API ĐỒNG BỘ DỮ LIỆU AN TOÀN THEO RBAC ====================
app.get('/api/sync', verifyToken, (req, res) => {
    const fullDB = readDB();
    res.json({ db: getScopedDB(fullDB, req.user) });
});

app.put('/api/sync', verifyToken, (req, res) => {
    const incoming = req.body.db;
    if (!incoming) return res.status(400).json({ message: 'Thiếu dữ liệu đồng bộ!' });

    const fullDB = readDB();

    if (req.user.role === 'manager') {
        if (incoming.managerAccount) fullDB.managerAccount = incoming.managerAccount;
        if (Array.isArray(incoming.rooms)) fullDB.rooms = incoming.rooms;
        if (Array.isArray(incoming.students)) fullDB.students = incoming.students;
        if (Array.isArray(incoming.repairs)) fullDB.repairs = incoming.repairs;
        if (Array.isArray(incoming.feedbacks)) fullDB.feedbacks = incoming.feedbacks;
        if (Array.isArray(incoming.bills)) fullDB.bills = incoming.bills;
        if (Array.isArray(incoming.notices)) fullDB.notices = incoming.notices;
    } else {
        const myIncoming = (incoming.students || []).find(s => s.username === req.user.username);
        const myStored = fullDB.students.find(s => s.username === req.user.username);
        if (myIncoming && myStored) {
            myStored.name = myIncoming.name;
            myStored.email = myIncoming.email;
            myStored.className = myIncoming.className;
            myStored.phone = myIncoming.phone;
            myStored.password = myIncoming.password;
            if (myIncoming.status === 'Chờ duyệt trả phòng' && myStored.status === 'Đang ở') {
                myStored.status = 'Chờ duyệt trả phòng';
                myStored.checkoutNote = '';
            } else if (myIncoming.status === 'Đang ở' && myStored.status === 'Chờ duyệt trả phòng') {
                myStored.status = 'Đang ở';
                myStored.checkoutNote = '';
            }
        }

        (incoming.repairs || []).forEach(r => {
            if (r.room === req.user.room && !fullDB.repairs.some(x => x.id === r.id)) {
                fullDB.repairs.unshift(r);
            }
        });

        (incoming.feedbacks || []).forEach(f => {
            if (!fullDB.feedbacks.some(x => x.id === f.id)) {
                fullDB.feedbacks.unshift(f);
            }
        });

        (incoming.bills || []).forEach(b => {
            if (b.room === req.user.room && b.status === 'Chờ xác nhận') {
                const storedBill = fullDB.bills.find(x => x.id === b.id && x.room === req.user.room);
                if (storedBill && storedBill.status === 'Chưa thanh toán') {
                    storedBill.status = 'Chờ xác nhận';
                }
            }
        });
    }

    writeDB(fullDB);
    res.json({ message: 'Đồng bộ thành công!', db: getScopedDB(fullDB, req.user) });
});

app.post('/api/reset', verifyToken, (req, res) => {
    if (req.user.role !== 'manager') return res.status(403).json({ message: 'Chỉ Quản lý được khôi phục dữ liệu!' });
    const fresh = JSON.parse(JSON.stringify(DEFAULT_DATA));
    writeDB(fresh);
    res.json({ db: fresh });
});

app.get('/api/health', (req, res) => {
    const db = readDB();
    res.json({ status: 'ONLINE', rooms: db.rooms.length, students: db.students.length });
});

readDB();
app.listen(PORT, () => {
    console.log('==================================================');
    console.log(' KTX B5 FULLSTACK SERVER DANG CHAY!');
    console.log(` Mo trinh duyet tai: http://localhost:${PORT}`);
    console.log('==================================================');
});
