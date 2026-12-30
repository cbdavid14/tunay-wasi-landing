// Departamento → provincia → distritos de «Mi Finca». La misma lista que GeoFinca.kt en Android.
export const GEO_FINCA: Record<string, Record<string, string[]>> = {
  "Amazonas": {
    "Bagua": ["Bagua","Aramango","Copallin","El Parco","Imaza","La Peca"],
    "Chachapoyas": ["Chachapoyas","Asunción","Balsas","La Jalca","Leimebamba","Molinopampa","Quinjalca"],
    "Rodríguez de Mendoza": ["San Nicolás","Cochamal","Huambo","Limabamba","Longar","Omia","Santa Rosa","Totora","Vista Alegre"],
    "Utcubamba": ["Bagua Grande","Cajaruro","Cumba","El Milagro","Jamalca","Lonya Grande","Yamón"],
  },
  "Ancash": {
    "Huaraz": ["Huaraz","Cochabamba","Colcabamba","Huanchay","Independencia","Jangas","La Libertad","Pampas Grande","Pampas Chico","Pira","Taricá"],
  },
  "Apurímac": {
    "Abancay": ["Abancay","Circa","Curahuasi","Huanipaca","Lambrama","Pichirhua","San Pedro de Cachora","Tamburco"],
  },
  "Arequipa": {
    "Arequipa": ["Arequipa","Alto Selva Alegre","Cayma","Cerro Colorado","Characato","Chiguata","Jacobo Hunter","La Joya","Mariano Melgar","Miraflores","Mollebaya","Paucarpata","Pocsi","Polobaya","Quequeña","Sabandía","Sachaca","San Juan de Siguas","San Juan de Tarucani","Santa Isabel de Siguas","Santa Rita de Siguas","Socabaya","Tiabaya","Uchumayo","Vitor","Yanahuara","Yarabamba","Yura"],
  },
  "Ayacucho": {
    "Huanta": ["Huanta","Ayahuanco","Huamanguilla","Iguain","Luricocha","Llochegua","Canayre","Pucacolpa","Chaca"],
    "La Mar": ["San Miguel","Anco","Ayna","Chilcas","Chungui","Luis Carranza","Santa Rosa","Tambo","Samugari","Anchihuay"],
  },
  "Cajamarca": {
    "Cajamarca": ["Cajamarca","Asunción","Chetilla","Cospan","Encañada","Jesús","Llacanora","Los Baños del Inca","Magdalena","Namora","San Juan"],
    "Chota": ["Chota","Anguia","Chimban","Cochabamba","Huambos","Lajas","Llama","Miracosta","Querocoto","Tacabamba"],
    "Cutervo": ["Cutervo","Callayuc","La Ramada","Pimpingos","San Luis de Lucma","Santo Tomás"],
    "Jaén": ["Jaén","Bellavista","Chontali","Colasay","Huabal","Las Pirias","Pomahuaca","Pucará","Sallique","San Felipe","San José del Alto","Santa Rosa"],
    "San Ignacio": ["San Ignacio","Chirinos","Huarango","La Coipa","Namballe","San José de Lourdes","Tabaconas"],
  },
  "Callao": {
    "Callao": ["Callao","Bellavista","Carmen de La Legua Reynoso","La Perla","La Punta","Ventanilla","Mi Perú"],
  },
  "Cusco": {
    "Calca": ["Calca","Coya","Lamay","Lares","Pisac","San Salvador","Taray","Yanatile"],
    "La Convención": ["Quillabamba","Echarate","Huayopata","Maranura","Ocobamba","Quellouno","Santa Ana","Santa Teresa","Vilcabamba"],
    "Paucartambo": ["Paucartambo","Challabamba","Colquepata","Huancarani","Kosñipata"],
  },
  "Huancavelica": {
    "Huancavelica": ["Huancavelica","Acobambilla","Acoria","Conayca","Cuenca","Huachocolpa","Huayllahuara","Izcuchaca","Laria","Manta","Mariscal Cáceres","Moya","Nuevo Occoro","Palca","Pilchaca","Vilca","Yauli"],
  },
  "Huánuco": {
    "Leoncio Prado": ["Rupa-Rupa","Daniel Alomía Robles","Hermílio Valdizán","José Crespo y Castillo","Luyando","Mariano D. Beraún"],
    "Marañón": ["Huacrachuco","Cholón","San Buenaventura"],
    "Puerto Inca": ["Puerto Inca","Codo del Pozuzo","Honoria","Tournavista","Yuyapichis"],
  },
  "Ica": {
    "Ica": ["Ica","La Tinguiña","Los Aquijes","Ocucaje","Pachacutec","Parcona","Pueblo Nuevo","Salas","San José de Los Molinos","San Juan Bautista","Santiago","Subtanjalla","Tate","Yauca del Rosario"],
  },
  "Junín": {
    "Chanchamayo": ["Chanchamayo","Perené","Pichanaqui","San Luis de Shuaro","San Ramón","Vitoc"],
    "Satipo": ["Satipo","Coviriali","Llaylla","Mazamari","Pampa Hermosa","Pangoa","Río Negro","Río Tambo"],
  },
  "La Libertad": {
    "Bolívar": ["Bolívar","Bambamarca","Condormarca","Longotea","Uchumarca","Ucuncha"],
    "Gran Chimú": ["Cascas","Lucma","Marmot","Sayapullo"],
    "Pataz": ["Tayabamba","Buldibuyo","Chilia","La Cuesta","Parcoy","Pataz","Pías","Santiago de Challas","Taurija","Urpay"],
  },
  "Lambayeque": {
    "Chiclayo": ["Chiclayo","Chongoyape","Eten","Eten Puerto","José Leonardo Ortiz","La Victoria","Lagunas","Monsefu","Nueva Arica","Oyotún","Pátapo","Picsi","Pimentel","Reque","Saña","Tumán"],
  },
  "Lima": {
    "Lima": ["Lima","Ancón","Ate","Barranco","Breña","Carabayllo","Chaclacayo","Chorrillos","Cieneguilla","Comas","El Agustino","Independencia","Jesús María","La Molina","La Victoria","Lince","Los Olivos","Lurigancho","Lurín","Magdalena del Mar","Miraflores","Pachacamac","Pucusana","Pueblo Libre","Puente Piedra","Punta Hermosa","Punta Negra","Rímac","San Bartolo","San Borja","San Isidro","San Juan de Lurigancho","San Juan de Miraflores","San Luis","San Martín de Porres","San Miguel","Santa Anita","Santa María del Mar","Santa Rosa","Santiago de Surco","Surquillo","Villa El Salvador","Villa María del Triunfo"],
  },
  "Loreto": {
    "Maynas": ["Iquitos","Alto Nanay","Fernando Lores","Indiana","Las Amazonas","Mazan","Napo","Punchana","Torres Causana","Belén","San Juan Bautista"],
  },
  "Madre de Dios": {
    "Tambopata": ["Tambopata","Inambari","Las Piedras","Laberinto"],
  },
  "Moquegua": {
    "Mariscal Nieto": ["Moquegua","Carumas","Cuchumbaya","Samegua","San Cristóbal","Torata"],
  },
  "Pasco": {
    "Oxapampa": ["Oxapampa","Chontabamba","Huancabamba","Palcazú","Pozuzo","Puerto Bermúdez","Villa Rica"],
  },
  "Piura": {
    "Ayabaca": ["Ayabaca","Frías","Jilili","Lagunas","Montero","Pacaipampa","Paimas","Sapillica","Sicchez","Suyo"],
    "Morropón": ["Chulucanas","Buenos Aires","Chalaco","La Matanza","Morropón","Salitral","Santo Domingo","Yamango"],
  },
  "Puno": {
    "Carabaya": ["Macusani","Ayapata","Coasa","Corani","Crucero","Ituata","Ollachea","San Gabán","Usicayos"],
    "Sandia": ["Sandia","Alto Inambari","Cuyocuyo","Limbani","Patambuco","Phara","Quiaca","San Juan del Oro","San Pedro de Putina Punco","Yanahuaya"],
  },
  "San Martín": {
    "El Dorado": ["San José de Sisa","Agua Blanca","San Martín","Santa Rosa","Shatoja"],
    "Lamas": ["Lamas","Alonso de Alvarado","Barranquita","Caynarachi","Cuñumbuqui","El Eslabón","Pinto Recodo","Shanao","Tabalosos","Zapatero"],
    "Mariscal Cáceres": ["Juanjuí","Campanilla","Huicungo","Pachiza","Pajarillo"],
    "Moyobamba": ["Moyobamba","Calzada","Habana","Jepelacio","Soritor","Yantalo"],
    "Rioja": ["Rioja","Awajun","Elías Soplin Vargas","Nueva Cajamarca","Pardo Miguel","Posic","San Fernando","Yuracyacu"],
  },
  "Tacna": {
    "Tacna": ["Tacna","Alto de la Alianza","Calana","Ciudad Nueva","Inclan","Pachia","Palca","Pocollay","Sama","Coronel Gregorio Albarracín Lanchipa"],
  },
  "Tumbes": {
    "Tumbes": ["Tumbes","Corrales","La Cruz","Pampas de Hospital","San Jacinto","San Juan de la Virgen"],
  },
  "Ucayali": {
    "Coronel Portillo": ["Callería","Campoverde","Iparía","Masisea","Yarinacocha","Nueva Requena","Manantay"],
  },
}
