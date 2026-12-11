jest.mock('jsonwebtoken')
jest.mock('../models/userModel')

const jwt = require('jsonwebtoken')
const User = require('../models/userModel')
const protect = require('../middleware/authMiddleware')
const {mockResponse} = require('./helpers/mockExpress')

beforeEach(() => {
    jest.clearAllMocks()
    process.env.JWT_SECRET = 'test-secret'
})

describe('auth middleware', () => {
    test('returns 401 when the authorization header is missing', async () => {
        const req = {headers: {}}
        const res = mockResponse()
        const next = jest.fn()

        await protect(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.body).toEqual({message: 'Not authorized. Token missing'})
        expect(next).not.toHaveBeenCalled()
    })

    test('returns 401 when the token format is invalid', async () => {
        const req = {
            headers: {authorization: 'Basic fake-token'}
        }
        const res = mockResponse()
        const next = jest.fn()

        await protect(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.body).toEqual({message: 'Not authorized. Token missing'})
        expect(next).not.toHaveBeenCalled()
    })

    test('adds the user to the request and calls next()', async () => {
        const req = {
            headers: {authorization: 'Bearer fake-token'}
        }
        const res = mockResponse()
        const next = jest.fn()
        const user = {
            _id: 'user-1',
            name: 'Alex',
            email: 'alex@example.com'
        }

        jwt.verify.mockReturnValue({id: 'user-1'})
        User.findById.mockResolvedValue(user)

        await protect(req, res, next)

        expect(jwt.verify).toHaveBeenCalledWith(
            'fake-token',
            'test-secret'
        )
        expect(User.findById).toHaveBeenCalledWith('user-1')
        expect(req.user).toBe(user)
        expect(next).toHaveBeenCalled()
    })

    test('returns 401 when the user no longer exists', async () => {
        const req = {
            headers: {authorization: 'Bearer fake-token'}
        }
        const res = mockResponse()
        const next = jest.fn()

        jwt.verify.mockReturnValue({id: 'missing-user'})
        User.findById.mockResolvedValue(null)

        await protect(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.body).toEqual({message: 'user no longer exists'})
        expect(next).not.toHaveBeenCalled()
    })

    test('returns 401 when JWT verification fails', async () => {
        const req = {
            headers: {authorization: 'Bearer bad-token'}
        }
        const res = mockResponse()
        const next = jest.fn()

        jwt.verify.mockImplementation(() => {
            throw new Error('Invalid token')
        })

        await protect(req, res, next)

        expect(res.status).toHaveBeenCalledWith(401)
        expect(res.body).toEqual({message: 'Invalid or expired token.'})
        expect(next).not.toHaveBeenCalled()
    })
})
