# Installation Guide

## 1. Prerequisites

Install the following:

- Node.js
- npm
- MongoDB
- VS Code

Check installation:

```bash
node -v
npm -v
mongosh --version
```

## 2. Initialize Project

```bash
npm init -y
```

## 3. Install Dependencies

```bash
npm install express mongoose bcryptjs jsonwebtoken dotenv cors
```

## 4. Install Nodemon

```bash
npm install --save-dev nodemon
```

## 5. Configure package.json

Add the following:

```json
{
  "type": "module",
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  }
}
```

## 6. Create .env File

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/student_management
JWT_SECRET=your_secret_key
```

## 7. Run the Project

Start MongoDB and run:

```bash
npm run dev
```

## 8. Access Server

```text
http://localhost:5000
```
