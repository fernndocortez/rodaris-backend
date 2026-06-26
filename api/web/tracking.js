const axios = require('axios');
const moment = require('moment');
const response_ = require('../../util/response');



exports.getTracking = async (ctx) => {
  try {
    const { tracking_code : code } = ctx.params;


    // 1. Obtener token
    const tokenResponse = await axios.post(
      'https://api15.mifact.net/47apirest/api/token/user',
      {
        user: 'gnovoa@rodaris.pe',
        pwd: null
      }
    );

    const token = tokenResponse.data.token;

    // 2. Consultar guía
    const guideResponse = await axios.post(
      'https://api15.mifact.net/47apirest/api/guiaRemision/consultaDocumentoGREAngular?page=0&size=10',
      {
        ruc_emisor: '20606350598',
        ser_gui: '',
        num_nif_dest: '',
        corr_gui_desde: code,
        corr_gui_hasta: code,
        est_guia: '0',
        fecha_desde_guia: '2026-01-01',
        fecha_hasta_guia: moment().format('YYYY-MM-DD'),
        usuario: 'gnovoa@rodaris.pe'
      },
      {
        headers: {
          Authorization: token,
          'Content-Type': 'application/json'
        }
      }
    );

    // Primer elemento del arreglo content
    console.log(guideResponse.data?.content)
    // const data = guideResponse.data?.content?.[0] || null;
    const item = guideResponse.data?.content?.[0];

    const data = item
        ? {
            guide: item.num_CORRE_GUR,
            vehicle: item.placa,
            destinatario: item.nom_RZN_SOC_DEST,
            fechaTraslado: item.fec_INI_TRASLADO,
            direccionLlegada: (item.dir_LLEGADA) ? item.dir_LLEGADA.toUpperCase() : item.dir_LLEGADA,
            direccionPartida: (item.dirPartida) ? item.dirPartida.toUpperCase() : item.dirPartida,
            category_id: item.txt_OBSERVACIONES?.trim() ? item.txt_OBSERVACIONES.trim().split(/\s+/)[0].toLowerCase() : 'otro'
            }
        : null;
        
    return ctx.body = response_.success(
      data,
      'Ok'
    );

  } catch (error) {
    console.error(
      error.response?.data || error.message
    );

    return ctx.body = response_.error(
      'Error consultando tracking'
    );
  }
};