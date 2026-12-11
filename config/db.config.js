require('dotenv').config();
const dns = require('dns');
const mongoose = require('mongoose')

// Optional: some networks return a bad DNS answer for mongodb+srv:// addresses
// (error "querySrv EBADRESP"). Set DNS_SERVERS=8.8.8.8,1.1.1.1 in .env to use public DNS.
if (process.env.DNS_SERVERS) {
    dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()));
}

const connectDB = async () => {
    try {

        await mongoose.connect(process.env.MONGO_URI)
        console.log('mongoDB connected successefully');
        
    } catch (error) {

        console.error('Database connection failed', error.message)
        process.exit(1)

    }
}

module.exports = connectDB