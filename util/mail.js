require('dotenv').config();
const recoverPasswordTemplate = require('./template/recoverPassword');
const otpTemplate = require('./template/otp');
const invoiceTemplate = require('./template/invoice');

const { Resend } = require('resend');

const resend = new Resend(process.env.RESEND_API_KEY);

const sendMail = async (
  toEmail = 'fernando.cortez@gmail.com',
  subject = 'Asunto',
  type = 'SIGNUP',
  data = {}
) => {
  try {
    if (process.env.ENVIRONMENT === 'DEV') {
      toEmail = process.env.TO_EMAIL_TEST || toEmail;
    }

    let htmlContext = '';

    switch (type) {
      
      case 'SIGNIN-OTP':
        htmlContext = await otpTemplate.generateHTML({
          otpCode: data.otpCode,
        });
        break;

      case 'INVOICE': 
        htmlContext = await invoiceTemplate.generateHTML({
          invoiceUrl: data.invoiceUrl,
        });
        break;
      default:
        htmlContext = '<p>Correo sin contenido</p>';
        break;
    }

    const result = await resend.emails.send({
      from: 'Lunchy <noreply@doublef.site>',
      to: toEmail,
      subject,
      html: htmlContext,
    });

    console.log('Correo enviado con Resend:', result);
    return result;
  } catch (error) {
    console.error('Error al enviar correo con Resend:', error);
    throw error;
  }
};

module.exports = {
  sendMail,
};
