/// @desc Finds a type of particle in a spawner by its id, name or number.
/// @arg template
/// @arg key

function api_find_particle_type(temp, key)
{
	var found, amount;
	found = null
	amount = 0

	for (var t = 0; t < ds_list_size(temp.pc_type_list); t++)
	{
		var ptype = temp.pc_type_list[|t];
		if (!is_string(key))
			continue

		if (ptype.save_id = key)
			return ptype

		if (ptype.name = key)
		{
			found = ptype
			amount++
		}
	}

	if (is_undefined(key) && ds_list_size(temp.pc_type_list) = 1)
		return temp.pc_type_list[|0]

	if (amount > 1)
		return api_error("Several types of particles have this name, use the id instead")

	if (found = null)
		return api_error("The type of particle was not found. Use the action list to see them")

	return found
}
