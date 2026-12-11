jest.mock('../models/userModel')
jest.mock('bcrypt')
jest.mock('jsonwebtoken')
jest.mock('dotenv', () => ({
    config: jest.fn()
}))

const {
    register,
    login,
    getUserById,
    updateUserById
} = require('../controllers/authController')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const User = require('../models/userModel')
const {mockRequest, mockResponse} = require('./helpers/mockExpress')

beforeEach(() => {
    jest.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret'
})

describe('register', () => {
    test('returns 400 when required fields are missing', async () => {
        const req = mockRequest({name: 'Alex'})
        const res = mockResponse()

        await register(req, res)

        expect(res.status).toHaveBeenCalledWith(400)
        expect(res.json).toHaveBeenCalledWith({
            message: 'please provide, name, email and password'
        })
    })

    test('registers a new user', async () => {
        const req = mockRequest({
            name: 'Alex',
            email: '  ALEX@example.com ',
            password: 'password123'
        })
        const res = mockResponse()

        User.findOne.mockResolvedValue(null)
        bcrypt.hash.mockResolvedValue('hashed-password')
        User.create.mockResolvedValue({
            _id: 'user-1',
            name: 'Alex',
            email: 'alex@example.com'
        })

        await register(req, res)

        expect(User.findOne).toHaveBeenCalledWith({
            email: 'alex@example.com'
        })
        expect(bcrypt.hash).toHaveBeenCalledWith('password123', 12)
        expect(User.create).toHaveBeenCalledWith({
            name: 'Alex',
            email: 'alex@example.com',
            password: 'hashed-password'
        })
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.body).toEqual({
            message: 'user registered successfully',
            user: {
                id: 'user-1',
                name: 'Alex',
                email: 'alex@example.com'
            }
        })
    })

    test('returns 400 when the user already exists', async () => {
        const req = mockRequest({
            name: 'Alex',
            email: 'alex@example.com',
            password: 'password123'
        })
        const res = mockResponse()

        User.findOne.mockResolvedValue({_id: 'existing-user'})

        await register(req, res)

        expect(res.status).toHaveBeenCalledWith(400)
        expect(res.body).toEqual({message: 'user already exists!'})
        expect(User.create).not.toHaveBeenCalled()
    })
})

describe('login', () => {
    test('logs in a user with the correct password', async () => {
        const req = mockRequest({
            name: 'Alex',
            email: '  ALEX@example.com ',
            password: 'password123'
        })
        const res = mockResponse()
        const user = {
            _id: 'user-1',
            name: 'Alex',
            email: 'alex@example.com',
            password: 'hashed-password'
        }
        const select = jest.fn().mockResolvedValue(user)

        User.findOne.mockReturnValue({select})
        bcrypt.compare.mockResolvedValue(true)
        jwt.sign.mockReturnValue('fake-token')

        await login(req, res)

        expect(User.findOne).toHaveBeenCalledWith({
            email: 'alex@example.com'
        })
        expect(select).toHaveBeenCalledWith('+password')
        expect(bcrypt.compare).toHaveBeenCalledWith(
            'password123',
            'hashed-password'
        )
        expect(jwt.sign).toHaveBeenCalledWith(
            {id: 'user-1'},
            'test-secret',
            {expiresIn: '30d'}
        )
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.body).toEqual({
            message: 'user logged In successfully',
            token: 'fake-token',
            user: {
                id: 'user-1',
                name: 'Alex',
                email: 'alex@example.com'
            }
        })
    })

    test('returns 401 when the user does not exist', async () => {
        const req = mockRequest({
            name: 'Alex',
            email: 'alex@example.com',
            password: 'password123'
        })
        const res = mockResponse()
        const select = jest.fn().mockResolvedValue(null)

        User.findOne.mockReturnValue({select})

        await login(req, res)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.body).toEqual({message: 'Invalid email or password'})
        expect(bcrypt.compare).not.toHaveBeenCalled()
    })
})

describe('getUserById', () => {
    test('returns a user by ID', async () => {
        const req = mockRequest({}, {id: 'user-1'})
        const res = mockResponse()

        User.findById.mockResolvedValue({
            _id: 'user-1',
            name: 'Alex',
            email: 'alex@example.com'
        })

        await getUserById(req, res)

        expect(User.findById).toHaveBeenCalledWith('user-1')
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.body).toEqual({
            message: 'user found successfully',
            user: {
                id: 'user-1',
                name: 'Alex',
                email: 'alex@example.com'
            }
        })
    })

    test('returns 404 when the user does not exist', async () => {
        const req = mockRequest({}, {id: 'missing-user'})
        const res = mockResponse()

        User.findById.mockResolvedValue(null)

        await getUserById(req, res)

        expect(res.status).toHaveBeenCalledWith(404)
        expect(res.body).toEqual({message: 'User not found'})
    })
})

describe('updateUserById', () => {
    test('updates a user by ID', async () => {
        const req = mockRequest(
            {name: 'Alex Updated', email: 'updated@example.com'},
            {id: 'user-1'}
        )
        const res = mockResponse()

        User.findByIdAndUpdate.mockResolvedValue({
            _id: 'user-1',
            name: 'Alex Updated',
            email: 'updated@example.com'
        })

        await updateUserById(req, res)

        expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
            'user-1',
            {
                name: 'Alex Updated',
                email: 'updated@example.com'
            },
            {
                new: true,
                runValidators: true
            }
        )
        expect(res.status).toHaveBeenCalledWith(201)
        expect(res.body).toEqual({
            message: 'user updated successfully',
            user: {
                id: 'user-1',
                name: 'Alex Updated',
                email: 'updated@example.com'
            }
        })
    })
})

