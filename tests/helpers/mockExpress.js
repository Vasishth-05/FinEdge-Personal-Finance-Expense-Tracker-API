const mockRequest = (body = {}, params = {}, user = {}) => {
    return {
        body,
        params,
        user
    }
}

const mockResponse = () => {
    const response = {
        statusCode: 200,
        body: null,
        status: jest.fn(function (statusCode) {
            response.statusCode = statusCode
            return response
        }),
        json: jest.fn(function (body) {
            response.body = body
            return response
        })
    }

    return response
}

module.exports = {
    mockRequest,
    mockResponse
}