const Ticket = require('../models/Ticket');

const BASE_TICKET_SEQUENCE = 1001;

async function generateTicketNumber(offset = 0) {
  const result = await Ticket.aggregate([
    { $match: { ticketNumber: /^TKT-\d+$/ } },
    {
      $project: {
        seqNum: {
          $toInt: {
            $substrBytes: ['$ticketNumber', 4, { $subtract: [{ $strLenBytes: '$ticketNumber' }, 4] }],
          },
        },
      },
    },
    { $sort: { seqNum: -1 } },
    { $limit: 1 },
  ]);

  const maxNum = result[0]?.seqNum ?? BASE_TICKET_SEQUENCE - 1;
  return `TKT-${Math.max(maxNum, BASE_TICKET_SEQUENCE - 1) + 1 + offset}`;
}

module.exports = { generateTicketNumber };
