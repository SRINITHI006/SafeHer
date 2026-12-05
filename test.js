const twilio = require('twilio');

const client = twilio(
'AC1e5bc8abac880dc5a72fa932f5fc3a0a',
'6707da74b240ec4a83d149e8b86444d2'
);

client.messages.create({
    body: 'Test SMS from SafeHer',
    from: '+16513821123',
    to: '+916379347830'
})
.then(msg => console.log(msg.sid))
.catch(err => console.log(err));