exports.generateHTML = async (data) => {
  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
    <meta charset="UTF-8" />
    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0"
    />

    <title>Comprobante de pedido</title>

    <style>

      body {

        font-family: -apple-system, BlinkMacSystemFont,
          "Segoe UI", Roboto, Oxygen, Ubuntu,
          Cantarell, "Open Sans", "Helvetica Neue",
          sans-serif;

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

        font-size: 20px;

        margin: 8px 0;
      }

      p {
        margin: 6px 0;
      }

      .button {

        display: inline-block;

        margin-top: 22px;

        padding: 14px 28px;

        background-color: #FFDF75;

        color: #1E4D1A !important;

        text-decoration: none;

        font-weight: 700;

        border-radius: 999px;

        font-size: 14px;
      }

      .footer {

        margin-top: 28px;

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

    </style>

    </head>

    <body>

      <table
        width="100%"
        cellpadding="0"
        cellspacing="0"
        border="0"
        style="background-color: #ffffff;"
      >

        <tr>

          <td
            align="center"
            style="background-color: #ffffff;"
          >

            <div class="container">

              <img
                src="https://res.cloudinary.com/deuzrgwjl/image/upload/v1774417875/lunchy_jtr3hf.png"
                alt="Lunchy"
                class="icon"
              />

              <h2>
                Tu pedido fue confirmado 🎉
              </h2>

              <p>
                Tu comprobante electrónico ya está disponible.
              </p>

              <p>
                Puedes descargar tu boleta o factura desde el siguiente botón:
              </p>

              <a
                href="${data.invoiceUrl}"
                class="button"
                target="_blank"
              >
                DESCARGAR COMPROBANTE
              </a>

              <p class="footer">

                Si tienes algún problema con tu pedido
                o comprobante, escríbenos a
                <a href="mailto:soporte@doublef.site">
                  soporte@doublef.site
                </a>

              </p>

              <div class="links">

                <a href="#">
                  Aviso de privacidad
                </a>

                |

                <a href="#">
                  Términos de uso
                </a>

              </div>

              <p class="footer">
                Lunchy © 2026
              </p>

            </div>

          </td>

        </tr>

      </table>

    </body>

    </html>
  `;
};