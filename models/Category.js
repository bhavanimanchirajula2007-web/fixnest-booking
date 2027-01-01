const { q, one, run } = require('./query');

exports.all = () => q('SELECT * FROM categories ORDER BY id');

exports.exists = (id) => !!one('SELECT 1 FROM categories WHERE id=?', id);

exports.create = (name) => run('INSERT INTO categories(name) VALUES(?)', name);

exports.update = (id, name) => run('UPDATE categories SET name=? WHERE id=?', name, id);

exports.remove = (id) => run('DELETE FROM categories WHERE id=?', id);
