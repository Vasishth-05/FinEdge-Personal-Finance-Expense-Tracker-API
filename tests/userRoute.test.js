jest.mock('../controllers/authController', () => ({
    register: jest.fn((req, res) => {
        return res.status(201).json({handler: 'register'})
    }),
    login: jest.fn((req, res) => {
        return res.status(201).json({handler: 'login'})
    }),
    getUserById: jest.fn((req, res) => {
        return res.status(200).json({handler: 'getUserById'})
    }),
    updateUserById: jest.fn((req, res) => {
        return res.status(200).json({handler: 'updateUserById'})
    })
}))

jest.mock('../middleware/authMiddleware', () =>
    jest.fn((req, res, next) => next())
)

const express = require('express')
const request = require('supertest')
const userRoute = require('../routes/userRoute')
const protect = require('../middleware/authMiddleware')
const {
    register,
    login,
    getUserById,
    updateUserById
} = require('../controllers/authController')

const app = express()
app.use(express.json())
app.use('/users', userRoute)

beforeEach(() => {
    jest.clearAllMocks()
})

describe('user routes', () => {
    test('POST /users/register calls the register controller', async () => {
        const response = await request(app)
            .post('/users/register')
            .send({name: 'Alex'})

        expect(response.status).toBe(201)
        expect(register).toHaveBeenCalled()
        expect(protect).not.toHaveBeenCalled()
    })

    test('POST /users/login calls the login controller', async () => {
        const response = await request(app)
            .post('/users/login')
            .send({email: 'alex@example.com'})

        expect(response.status).toBe(201)
        expect(login).toHaveBeenCalled()
        expect(protect).not.toHaveBeenCalled()
    })

    test('GET /users/:id uses auth middleware and getUserById', async () => {
        const response = await request(app).get('/users/user-1')

        expect(response.status).toBe(200)
        expect(protect).toHaveBeenCalled()
        expect(getUserById).toHaveBeenCalled()
    })

    test('PATCH /users/:id uses auth middleware and updateUserById', async () => {
        const response = await request(app)
            .patch('/users/user-1')
            .send({name: 'Alex Updated'})

        expect(response.status).toBe(200)
        expect(protect).toHaveBeenCalled()
        expect(updateUserById).toHaveBeenCalled()
    })
})
