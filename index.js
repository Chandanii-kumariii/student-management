import express from "express";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();

app.use(express.json());
app.use(cors());




mongoose.connect('mongodb://127.0.0.1:27017')
.then(()=>{
    console.log('connect established');
})
.catch(err=>{
    console.log('something went wrong');
});




const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true
    },

    role: {
      type: String,
      enum: ["admin", "student"],
      default: "student"
    }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);




const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    age: {
      type: Number,
      required: true,
      min: 1
    },

    marks: {
      type: Number,
      required: true,
      min: 0,
      max: 100
    },

    city: {
      type: String,
      required: true,
      trim: true
    },

    department: {
      type: String,
      required: true,
      trim: true
    }
  },
  { timestamps: true }
);

const Student = mongoose.model("Student", studentSchema);



const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      role: user.role
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};



app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must contain at least 6 characters"
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim()
    });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists"
      });
    }

   
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      email,
      password: hashedPassword,
      role: "student"
    });

    const token = generateToken(user);

    res.status(201).json({
      message: "User registered successfully",
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});




app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }


    const user = await User.findOne({
      email: email.toLowerCase().trim()
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }

    
    const isMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password"
      });
    }


    const token = generateToken(user);

    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
});




const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Token missing"
      });
    }

    const token = authHeader.split(" ")[1];

    
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );


    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        message: "User not found"
      });
    }

    req.user = user;

    next();

  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token"
    });
  }
};



const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({
      message: "Access denied. Admin only."
    });
  }

  next();
};


app.post(
  "/api/students",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      const {
        name,
        email,
        age,
        marks,
        city,
        department
      } = req.body;

      const student = await Student.create({
        name,
        email,
        age,
        marks,
        city,
        department
      });

      res.status(201).json({
        message: "Student added successfully",
        student
      });

    } catch (error) {
      res.status(400).json({
        message: error.message
      });
    }
  }
);



app.get(
  "/api/students",
  protect,
  async (req, res) => {
    try {
      const {
        city,
        department,
        minMarks,
        minAge,
        maxAge,
        sort,
        page = 1,
        limit = 10
      } = req.query;


      const filter = {};

      if (city) {
        filter.city = {
          $regex: city,
          $options: "i"
        };
      }

      if (department) {
        filter.department = {
          $regex: department,
          $options: "i"
        };
      }

      
      if (minMarks !== undefined) {
        const marksValue = Number(minMarks);

        if (!Number.isFinite(marksValue)) {
          return res.status(400).json({
            message: "Invalid minMarks value"
          });
        }

        filter.marks = {
          $gt: marksValue
        };
      }

   
      if (minAge !== undefined || maxAge !== undefined) {
        const min = minAge === undefined ? 0 : Number(minAge);
        const max = maxAge === undefined ? Infinity : Number(maxAge);

        if (
          !Number.isFinite(min) ||
          (maxAge !== undefined && !Number.isFinite(max)) ||
          min < 0 ||
          max < min
        ) {
          return res.status(400).json({
            message: "Invalid age range"
          });
        }

        filter.age = {
          $gte: min
        };

        if (maxAge !== undefined) {
          filter.age.$lte = max;
        }
      }


      let sortOption = {};

      if (sort === "asc") {
        sortOption.marks = 1;
      } else if (sort === "desc") {
        sortOption.marks = -1;
      }


      const currentPage = Number(page);
      const pageLimit = Number(limit);

      if (
        !Number.isInteger(currentPage) ||
        !Number.isInteger(pageLimit) ||
        currentPage < 1 ||
        pageLimit < 1 ||
        pageLimit > 100
      ) {
        return res.status(400).json({
          message: "Invalid page or limit"
        });
      }

      const skip = (currentPage - 1) * pageLimit;

      const students = await Student.find(filter)
        .sort(sortOption)
        .skip(skip)
        .limit(pageLimit);

      const totalStudents = await Student.countDocuments(filter);

      res.status(200).json({
        message: "Students retrieved successfully",

        totalStudents,

        currentPage,

        totalPages: Math.ceil(
          totalStudents / pageLimit
        ),

        students
      });

    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);




app.get(
  "/api/students/:id",
  protect,
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid student ID"
        });
      }

      const student = await Student.findById(
        req.params.id
      );

      if (!student) {
        return res.status(404).json({
          message: "Student not found"
        });
      }

      res.status(200).json({
        message: "Student found",
        student
      });

    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);




app.put(
  "/api/students/:id",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid student ID"
        });
      }

     
      const allowedFields = [
        "name",
        "email",
        "age",
        "marks",
        "city",
        "department"
      ];

      const updates = {};

      for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
          updates[field] = req.body[field];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          message: "No valid fields provided"
        });
      }

      const student = await Student.findByIdAndUpdate(
        req.params.id,
        updates,
        {
          new: true,
          runValidators: true
        }
      );

      if (!student) {
        return res.status(404).json({
          message: "Student not found"
        });
      }

      res.status(200).json({
        message: "Student updated successfully",
        student
      });

    } catch (error) {
      res.status(400).json({
        message: error.message
      });
    }
  }
);




app.delete(
  "/api/students/:id",
  protect,
  adminOnly,
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({
          message: "Invalid student ID"
        });
      }

      const student = await Student.findByIdAndDelete(
        req.params.id
      );

      if (!student) {
        return res.status(404).json({
          message: "Student not found"
        });
      }

      res.status(200).json({
        message: "Student deleted successfully"
      });

    } catch (error) {
      res.status(500).json({
        message: error.message
      });
    }
  }
);



app.get("/", (req, res) => {
  res.send("Student Management API is Running");
});



const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});