function action_tl_volume_noise_size(value, add)
{
	if (history_undo)
	{
		with (history_data)
			for (var t = 0; t < save_var_amount; t++)
				with (save_id_find(save_var_save_id[t]))
					volume_noise_size = other.save_var_old_value[t]
	}
	else if (history_redo)
	{
		with (history_data)
			for (var t = 0; t < save_var_amount; t++)
				with (save_id_find(save_var_save_id[t]))
					volume_noise_size = other.save_var_new_value[t]
	}
	else
	{
		var hobj, nval;
		hobj = history_save_var_start(action_tl_volume_noise_size, true);

		with (obj_timeline)
		{
			if (!selected)
				continue

			nval = volume_noise_size * add + value

			with (hobj)
				history_save_var(other.id, other.volume_noise_size, nval)

			volume_noise_size = nval
		}
	}
}
