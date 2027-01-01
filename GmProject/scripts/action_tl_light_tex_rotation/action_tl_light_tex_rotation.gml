function action_tl_light_tex_rotation(value, add)
{
	if (history_undo)
	{
		with (history_data)
			for (var t = 0; t < save_var_amount; t++)
				with (save_id_find(save_var_save_id[t]))
					light_tex_rotation = other.save_var_old_value[t]
	}
	else if (history_redo)
	{
		with (history_data)
			for (var t = 0; t < save_var_amount; t++)
				with (save_id_find(save_var_save_id[t]))
					light_tex_rotation = other.save_var_new_value[t]
	}
	else
	{
		var hobj, nval;
		hobj = history_save_var_start(action_tl_light_tex_rotation, true);

		with (obj_timeline)
		{
			if (!selected)
				continue

			nval = light_tex_rotation * add + value

			with (hobj)
				history_save_var(other.id, other.light_tex_rotation, nval)

			light_tex_rotation = nval
		}
	}
}
