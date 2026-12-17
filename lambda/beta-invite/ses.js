'use strict'

const nodemailer = require('nodemailer')

let _transporter

function getTransporter() {
  if (_transporter) return _transporter
  _transporter = nodemailer.createTransport({
    SES: {
      aws: require('@aws-sdk/client-ses'),
      region: process.env.AWS_REGION || 'us-east-1',
    },
  })
  return _transporter
}

/**
 * @param {{ to: string, subject: string, html: string, from?: string, headers?: Record<string,string> }} opts
 */
async function sendMail(opts) {
  const from = opts.from || process.env.SES_FROM_EMAIL || 'TunayWasi <tunaywasi@gmail.com>'
  const transporter = getTransporter()
  await transporter.sendMail({
    from,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    headers: opts.headers || {},
  })
}

module.exports = { sendMail }
