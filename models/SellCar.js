const { pool } = require("../database/dbConnection");

const mapCar = (row) => ({
  _id: row.id,
  id: row.id,
  carName: row.car_name,
  brand: row.brand || "",
  model: row.model,
  fuelType: row.fuel_type,
  bodyType: row.body_type,
  rate: Number(row.rate),
  documentPhoto: row.document_photo,
  carPhotos: row.car_photos || [],
  userId: row.user_id,
  isSold: row.is_sold,
  createdAt: row.created_at,
  toObject() {
    return {
      _id: this._id,
      id: this.id,
      carName: this.carName,
      brand: this.brand,
      model: this.model,
      fuelType: this.fuelType,
      bodyType: this.bodyType,
      rate: this.rate,
      documentPhoto: this.documentPhoto,
      carPhotos: this.carPhotos,
      userId: this.userId,
      isSold: this.isSold,
      createdAt: this.createdAt,
    };
  },
});

class SellCar {
  constructor({ carName, brand, model, fuelType, bodyType, rate, documentPhoto, carPhotos, userId }) {
    this.carName = carName;
    this.brand = brand;
    this.model = model;
    this.fuelType = fuelType;
    this.bodyType = bodyType;
    this.rate = rate;
    this.documentPhoto = documentPhoto;
    this.carPhotos = carPhotos;
    this.userId = userId;
  }

  async save() {
    const result = await pool.query(
      `INSERT INTO sell_cars
        (car_name, brand, model, fuel_type, body_type, rate, document_photo, car_photos, user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        this.carName,
        this.brand,
        this.model,
        this.fuelType,
        this.bodyType,
        this.rate,
        this.documentPhoto,
        this.carPhotos,
        this.userId,
      ]
    );
    Object.assign(this, mapCar(result.rows[0]));
    return this;
  }

  static async find(query = {}) {
    const hasUserId = Object.prototype.hasOwnProperty.call(query, "userId");
    let result;

    if (hasUserId) {
      result = await pool.query(
        "SELECT * FROM sell_cars WHERE user_id = $1 ORDER BY created_at DESC",
        [query.userId]
      );
    } else {
      const conditions = ["is_sold = FALSE"];
      const values = [];
      const addValue = (value) => {
        values.push(value);
        return `$${values.length}`;
      };

      if (typeof query.carName === "string" && query.carName.trim()) {
        const normalizedCarName = query.carName.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        conditions.push(
          `REGEXP_REPLACE(LOWER(car_name), '[^a-z0-9]', '', 'g') LIKE ${addValue(`%${normalizedCarName}%`)}`
        );
      }

      if (typeof query.company === "string" && query.company.trim()) {
        const normalizedCompany = query.company.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        const companyParam = addValue(normalizedCompany);
        const nameParam = addValue(`%${normalizedCompany}%`);
        conditions.push(`(
          REGEXP_REPLACE(LOWER(COALESCE(brand, '')), '[^a-z0-9]', '', 'g') = ${companyParam}
          OR (
            COALESCE(TRIM(brand), '') = ''
            AND REGEXP_REPLACE(LOWER(car_name), '[^a-z0-9]', '', 'g') LIKE ${nameParam}
          )
        )`);
      }

      if (typeof query.bodyType === "string" && query.bodyType.trim()) {
        conditions.push(`LOWER(TRIM(body_type)) = LOWER(${addValue(query.bodyType.trim())})`);
      }

      if (typeof query.fuelType === "string" && query.fuelType.trim()) {
        conditions.push(`LOWER(TRIM(fuel_type)) = LOWER(${addValue(query.fuelType.trim())})`);
      }

      const budgetRanges = {
        under10L: { max: 1000000 },
        "10-30L": { min: 1000000, max: 3000000 },
        "30Lplus": { min: 3000000, above: true },
      };
      const selectedBudget = budgetRanges[query.budget];

      if (selectedBudget?.min !== undefined) {
        conditions.push(`rate ${selectedBudget.above ? ">" : ">="} ${addValue(selectedBudget.min)}`);
      }
      if (selectedBudget?.max !== undefined) {
        conditions.push(`rate ${query.budget === "under10L" ? "<" : "<="} ${addValue(selectedBudget.max)}`);
      }

      result = await pool.query(
        `SELECT * FROM sell_cars
         WHERE ${conditions.join("\nAND ")}
         ORDER BY created_at DESC`,
        values
      );
    }

    return result.rows.map(mapCar);
  }

  static async findById(id) {
    const result = await pool.query("SELECT * FROM sell_cars WHERE id = $1 LIMIT 1", [id]);
    return result.rows[0] ? mapCar(result.rows[0]) : null;
  }

  static async findByIdAndDelete(id) {
    await pool.query("DELETE FROM sell_cars WHERE id = $1", [id]);
  }

  static async markAsSold(id) {
    await pool.query("UPDATE sell_cars SET is_sold = TRUE WHERE id = $1", [id]);
  }
}

module.exports = SellCar;
