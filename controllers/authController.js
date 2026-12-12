require('dotenv').config();
const bcrypt = require('bcrypt')
const User = require('../models/userModel')
const jwt = require('jsonwebtoken')

const register = async (req,res,next) => {
    try {
        const {name,email,password} = req.body || {};

        if(!name||!email||!password){
            return res.status(400).json({
                message: 'please provide, name, email and password'
            })
        }

        const normalizedEmail = email.trim().toLowerCase();

        const existingUser = await User.findOne({
            email:normalizedEmail
        })

        if(existingUser){
            return res.status(400).json({
                message: 'user already exists!'
            })
        }

        const hashedPassword = await bcrypt.hash(password,12)

        const user = await User.create({
            name,
            email: normalizedEmail,
            password: hashedPassword
        })

        return res.status(201).json({
            message: 'user registered successfully',
            user : {
                id : user._id,
                name: user.name,
                email: user.email
            }
        })
    } catch (error) {
        next(error) // send the error to the global errorHandler instead of stopping the server
    }
}

const login = async (req,res,next) => {
    try {
        const {name,email,password} = req.body || {};

        if(!name||!email||!password){
            return res.status(400).json({
                message: 'please provide name,email,password'
            })
        }

        const normalisedEmail = email.trim().toLowerCase();

        const user = await User.findOne({
            email:normalisedEmail
        }).select(
            '+password'
        )

        if(!user){
            return res.status(401).json({
                message: 'Invalid email or password'
            })
        }

        const isMatch = await bcrypt.compare(password,user.password);

        if(!isMatch){
            return res.status(401).json({
                message: 'Invalid Password'
            })
        }

        const token = jwt.sign(
            {
                id: user._id
            },
            process.env.JWT_SECRET,
            {
                expiresIn:'30d'
            }
        )

        return res.status(201).json({
            message:'user logged In successfully',
            token,
            user: {
                id:user._id,
                name:user.name,
                email:user.email
            }
        })
    } catch (error) {
        next(error)
    }
}

const getUserById = async (req,res,next) => {
    try {
        
        const id = req.params.id;

        const user = await User.findById(id)

        if(!user){
            return res.status(404).json({
                message: 'User not found'
            })
        }

        return res.status(201).json({
            message: 'user found successfully',
            user: {
                id : user._id,
                name: user.name,
                email: user.email
            }
        })   

    } catch (error) {
        next(error)
    }
}

const updateUserById = async(req,res,next) => {
    try {
        const id = req.params.id;

        const user = await User.findByIdAndUpdate(
            id,
            {
                name: req.body.name,
                email:req.body.email
            },
            {
                new:true,
                runValidators:true
            }
        );

        if(!user){
                return res.status(404).json({
                    message: 'User not found'
                })
            }

        return res.status(201).json({
            message: 'user updated successfully',
            user: {
                id : user._id,
                name: user.name,
                email: user.email
            }
        })

    } catch (error) {
        next(error)
    }

}


module.exports = {
    register,
    login,
    getUserById,
    updateUserById
}