exports.generateHTML = async (data) => {
  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Verificación de correo</title>
    <style>
        body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Open Sans", "Helvetica Neue", sans-serif;
        background-color: #ffffff;
        color: #333333;
        margin: 0;
        padding: 0;
        font-size: 14px;
        line-height: 1.4;
        }
        table {
        background-color: #ffffff !important;
        }
        .container {
        padding: 24px 16px;
        max-width: 520px;
        margin: 0 auto;
        text-align: center;
        background-color: #ffffff;
        }
        .icon {
        width: 90px;
        margin-bottom: 12px;
        }
        h2 {
        font-size: 18px;
        margin: 8px 0;
        }
        p {
        margin: 6px 0;
        }
        .code-box {
        background-color: #f1f9f8;
        padding: 12px 18px;
        margin: 18px auto;
        font-size: 24px;
        font-weight: 600;
        width: fit-content;
        border-radius: 8px;
        letter-spacing: 8px;
        }
        .footer {
        margin-top: 20px;
        font-size: 11px;
        color: #888888;
        }
        .links {
        margin-top: 12px;
        font-size: 12px;
        }
        .links a {
        margin: 0 6px;
        text-decoration: none;
        color: #0088cc;
        }
        .social-icons {
        margin-top: 12px;
        }
        .social-icons img {
        width: 18px;
        margin: 0 5px;
        vertical-align: middle;
        }
    </style>
    </head>
    <body>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff;">
        <tr>
        <td align="center" style="background-color: #ffffff;">
            <div class="container">
            <img src="https://res.cloudinary.com/deuzrgwjl/image/upload/v1774417875/lunchy_jtr3hf.png" alt="Icono Lunchy" class="icon" />
            <h2>Verificación de correo electrónico</h2>
            <p>Tu código está listo:</p>
            <div class="code-box">${data.otpCode}</div>

            <p>¿Necesitas ayuda con la verificación? Escríbenos <a href="mailto:soporte@doublef.site">aquí</a>.</p>

            <p class="footer">
                Si no solicitaste este código, simplemente ignora este mensaje.<br />
                Tal vez alguien escribió mal su correo.
            </p>

            <div class="links">
                <a href="#">Aviso de privacidad</a> | <a href="#">Términos de uso</a>
            </div>

            <p class="footer">Lunchy © 2026</p>
            </div>
        </td>
        </tr>
    </table>
    </body>
    </html>


  `;
};
